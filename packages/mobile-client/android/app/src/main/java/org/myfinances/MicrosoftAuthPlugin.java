package org.myfinances;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Signs in to Microsoft in the browser, which comes back through the app. */
@CapacitorPlugin(name = "MicrosoftAuth")
public class MicrosoftAuthPlugin extends Plugin {

    private PluginCall signInCall;
    private String state;
    private String verifier;

    @PluginMethod
    public void isAvailable(PluginCall call) {
        JSObject response = new JSObject();
        response.put("isAvailable", !MicrosoftTokens.clientId(getContext()).isEmpty());
        call.resolve(response);
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        String clientId = MicrosoftTokens.clientId(getContext());
        if (clientId.isEmpty()) {
            call.reject("The Microsoft sign-in is not configured in this version of the app.");
            return;
        }
        rejectPending("Another sign-in replaced this one.");

        signInCall = call;
        state = OAuthCodes.random();
        verifier = OAuthCodes.random();
        Uri url = Uri.parse(MicrosoftTokens.AUTHORITY + "authorize")
            .buildUpon()
            .appendQueryParameter("client_id", clientId)
            .appendQueryParameter("response_type", "code")
            .appendQueryParameter("redirect_uri", MicrosoftTokens.REDIRECT_URI)
            .appendQueryParameter("scope", MicrosoftTokens.SCOPES)
            .appendQueryParameter("state", state)
            .appendQueryParameter("code_challenge", OAuthCodes.challenge(verifier))
            .appendQueryParameter("code_challenge_method", "S256")
            // Lets another account be chosen after signing out.
            .appendQueryParameter("prompt", "select_account")
            .build();
        try {
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW, url));
        } catch (ActivityNotFoundException error) {
            rejectPending("No web browser is available to sign in.");
        }
    }

    @PluginMethod
    public void getAccessToken(PluginCall call) {
        getBridge().execute(() -> {
            try {
                resolveToken(call, MicrosoftTokens.accessToken(getContext()));
            } catch (Exception error) {
                call.reject(error.getMessage());
            }
        });
    }

    @PluginMethod
    public void signOut(PluginCall call) {
        MicrosoftTokens.clear(getContext());
        call.resolve();
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        Uri url = intent.getData();
        if (signInCall == null || url == null || !url.toString().startsWith(MicrosoftTokens.REDIRECT_URI)) {
            return;
        }
        PluginCall call = signInCall;
        String expected = state;
        String codeVerifier = verifier;
        signInCall = null;

        String code = url.getQueryParameter("code");
        if (code == null || !expected.equals(url.getQueryParameter("state"))) {
            call.reject("Microsoft did not complete the sign-in: " + url.getQueryParameter("error"));
            return;
        }
        getBridge().execute(() -> {
            try {
                resolveToken(call, MicrosoftTokens.redeem(getContext(), code, codeVerifier));
            } catch (Exception error) {
                call.reject(error.getMessage());
            }
        });
    }

    // The redirect arrives before this, so a sign-in still waiting was left.
    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        rejectPending("The Microsoft sign-in was canceled.");
    }

    private void rejectPending(String reason) {
        if (signInCall != null) {
            signInCall.reject(reason);
            signInCall = null;
        }
    }

    private static void resolveToken(PluginCall call, String accessToken) {
        JSObject response = new JSObject();
        response.put("accessToken", accessToken);
        call.resolve(response);
    }
}
