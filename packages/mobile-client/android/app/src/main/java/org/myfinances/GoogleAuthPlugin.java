package org.myfinances;

import android.accounts.Account;
import android.accounts.AccountManager;
import android.app.Activity;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.common.AccountPicker;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

@CapacitorPlugin(name = "GoogleAuth")
public class GoogleAuthPlugin extends Plugin {

    private ActivityResultLauncher<IntentSenderRequest> authorizationLauncher;
    private PluginCall authorizationCall;
    private ActivityResultLauncher<Intent> accountLauncher;
    private PluginCall accountCall;

    @Override
    public void load() {
        authorizationLauncher = getActivity()
            .getActivityResultRegistry()
            .register(
                "google-auth-authorization",
                getActivity(),
                new ActivityResultContracts.StartIntentSenderForResult(),
                this::handleAuthorizationResult
            );
        accountLauncher = getActivity()
            .getActivityResultRegistry()
            .register(
                "google-auth-account",
                getActivity(),
                new ActivityResultContracts.StartActivityForResult(),
                this::handleAccountResult
            );
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        if (accountCall != null || authorizationCall != null) {
            call.reject("Another Google authorization is already in progress.");
            return;
        }
        // Always asked, so that another account can be chosen after signing out.
        accountCall = call;
        saveCall(call);
        accountLauncher.launch(
            AccountPicker.newChooseAccountIntent(
                new AccountPicker.AccountChooserOptions.Builder()
                    .setAllowableAccountsTypes(Collections.singletonList("com.google"))
                    .setAlwaysShowAccountPicker(true)
                    .build()
            )
        );
    }

    private void handleAccountResult(ActivityResult result) {
        PluginCall call = accountCall;
        accountCall = null;
        if (call == null) {
            return;
        }

        String email = result.getData() == null
            ? null
            : result.getData().getStringExtra(AccountManager.KEY_ACCOUNT_NAME);
        if (result.getResultCode() != Activity.RESULT_OK || email == null) {
            call.reject("Google authorization was canceled.");
            return;
        }

        authorize(
            call,
            Arrays.asList(new Scope("openid"), new Scope("email"), new Scope("profile")),
            new Account(email, "com.google")
        );
    }

    @PluginMethod
    public void authorizeDrive(PluginCall call) {
        String email = call.getString("email");
        if (email == null || email.isEmpty()) {
            call.reject("A signed-in Google account is required.");
            return;
        }

        authorize(
            call,
            Arrays.asList(
                new Scope("https://www.googleapis.com/auth/drive.file"),
                new Scope("https://www.googleapis.com/auth/drive.readonly")
            ),
            new Account(email, "com.google")
        );
    }

    private void authorize(PluginCall call, List<Scope> scopes, Account account) {
        if (authorizationCall != null) {
            call.reject("Another Google authorization is already in progress.");
            return;
        }

        AuthorizationRequest.Builder request = AuthorizationRequest.builder()
            .setRequestedScopes(new ArrayList<>(scopes));
        if (account != null) {
            request.setAccount(account);
        }

        Identity.getAuthorizationClient(getActivity())
            .authorize(request.build())
            .addOnSuccessListener(result -> handleAuthorization(call, result))
            .addOnFailureListener(error ->
                call.reject("Google authorization failed: " + error.getMessage())
            );
    }

    private void handleAuthorization(PluginCall call, AuthorizationResult result) {
        if (!result.hasResolution()) {
            resolveAccessToken(call, result);
            return;
        }

        if (result.getPendingIntent() == null) {
            call.reject("Google authorization did not return a sign-in prompt.");
            return;
        }

        authorizationCall = call;
        saveCall(call);
        IntentSenderRequest request = new IntentSenderRequest.Builder(
            result.getPendingIntent().getIntentSender()
        ).build();
        authorizationLauncher.launch(request);
    }

    private void handleAuthorizationResult(ActivityResult result) {
        PluginCall call = authorizationCall;
        authorizationCall = null;
        if (call == null) {
            return;
        }

        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("Google authorization was canceled.");
            return;
        }

        try {
            AuthorizationResult authorization = Identity.getAuthorizationClient(getActivity())
                .getAuthorizationResultFromIntent(result.getData());
            resolveAccessToken(call, authorization);
        } catch (ApiException error) {
            call.reject("Google authorization failed: " + error.getMessage());
        }
    }

    private void resolveAccessToken(PluginCall call, AuthorizationResult result) {
        String accessToken = result.getAccessToken();
        if (accessToken == null || accessToken.isEmpty()) {
            call.reject("Google did not return an access token.");
            return;
        }

        JSObject response = new JSObject();
        response.put("accessToken", accessToken);
        call.resolve(response);
    }
}
