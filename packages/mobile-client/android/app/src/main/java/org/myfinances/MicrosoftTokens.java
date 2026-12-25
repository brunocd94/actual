package org.myfinances;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.util.LinkedHashMap;
import java.util.Map;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The Microsoft session, shared by the screen and the background backup. Only
 * the refresh token is kept, encrypted with a key that never leaves the phone.
 */
final class MicrosoftTokens {

    static final String REDIRECT_URI = "org.myfinances://microsoft-auth";
    static final String SCOPES = "offline_access User.Read Files.ReadWrite.AppFolder";
    static final String AUTHORITY = "https://login.microsoftonline.com/common/oauth2/v2.0/";

    private static final String KEY_ALIAS = "microsoft-refresh-token";
    private static final String TOKEN = "token";
    private static final String VECTOR = "vector";

    private MicrosoftTokens() {}

    static String clientId(Context context) {
        return context.getString(R.string.microsoft_client_id).trim();
    }

    /** Trades the code of a sign-in for a session and returns its access token. */
    static synchronized String redeem(Context context, String code, String verifier) throws Exception {
        Map<String, String> fields = new LinkedHashMap<>();
        fields.put("grant_type", "authorization_code");
        fields.put("code", code);
        fields.put("redirect_uri", REDIRECT_URI);
        fields.put("code_verifier", verifier);
        return request(context, fields);
    }

    static synchronized String accessToken(Context context) throws Exception {
        String refreshToken = read(context);
        if (refreshToken == null) {
            throw new IOException(CloudProvider.AUTHORIZATION_REQUIRED);
        }
        Map<String, String> fields = new LinkedHashMap<>();
        fields.put("grant_type", "refresh_token");
        fields.put("refresh_token", refreshToken);
        return request(context, fields);
    }

    static synchronized void clear(Context context) {
        preferences(context).edit().clear().apply();
    }

    private static String request(Context context, Map<String, String> fields)
        throws IOException, JSONException, GeneralSecurityException {
        fields.put("client_id", clientId(context));
        fields.put("scope", SCOPES);
        HttpURLConnection connection = CloudHttp.open(null, AUTHORITY + "token", "POST");
        try {
            CloudHttp.send(
                connection,
                "application/x-www-form-urlencoded",
                OAuthCodes.form(fields).getBytes(StandardCharsets.UTF_8)
            );
            int status = connection.getResponseCode();
            if (status >= 200 && status < 300) {
                JSONObject response = CloudHttp.readJson(connection.getInputStream());
                String refreshToken = response.optString("refresh_token");
                if (!refreshToken.isEmpty()) {
                    write(context, refreshToken);
                }
                return response.getString("access_token");
            }
            String error = connection.getErrorStream() == null
                ? ""
                : CloudHttp.readJson(connection.getErrorStream()).optString("error");
            // Expired or revoked: only signing in again helps.
            if ("invalid_grant".equals(error) || "interaction_required".equals(error)) {
                throw new IOException(CloudProvider.AUTHORIZATION_REQUIRED);
            }
            throw new IOException("Microsoft sign-in failed (" + status + " " + error + ").");
        } finally {
            connection.disconnect();
        }
    }

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("microsoft-auth", Context.MODE_PRIVATE);
    }

    private static SecretKey key() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(KEY_ALIAS)) {
            return (SecretKey) store.getKey(KEY_ALIAS, null);
        }
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(
            new KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .build()
        );
        return generator.generateKey();
    }

    private static void write(Context context, String value) throws GeneralSecurityException, IOException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key());
        byte[] token = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
        preferences(context)
            .edit()
            .putString(TOKEN, Base64.encodeToString(token, Base64.NO_WRAP))
            .putString(VECTOR, Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP))
            .apply();
    }

    private static String read(Context context) throws IOException {
        String token = preferences(context).getString(TOKEN, null);
        String vector = preferences(context).getString(VECTOR, null);
        if (token == null || vector == null) {
            return null;
        }
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(vector, Base64.NO_WRAP)));
            return new String(cipher.doFinal(Base64.decode(token, Base64.NO_WRAP)), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException error) {
            // A phone restored from its own backup brings the text, not the key.
            return null;
        }
    }
}
