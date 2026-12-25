package org.myfinances;

import android.accounts.Account;
import android.content.Context;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;
import com.google.android.gms.tasks.Tasks;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URLEncoder;
import java.util.Arrays;
import java.util.concurrent.TimeUnit;

class GoogleDriveProvider implements CloudProvider {

    static final String NAME = "google";

    private static final int AUTHORIZATION_TIMEOUT_MILLIS = 60_000;
    private static final String FILES_URL = "https://www.googleapis.com/drive/v3/files/";
    private static final String UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files/";

    @Override
    public void replace(Context context, String account, String fileId, byte[] data) throws Exception {
        String token = authorize(context, account);
        String id = URLEncoder.encode(fileId, "UTF-8");
        assertNotDeleted(token, id);
        upload(token, id, data);
    }

    private static String authorize(Context context, String email) throws Exception {
        AuthorizationRequest request = AuthorizationRequest.builder()
            .setRequestedScopes(
                Arrays.asList(
                    new Scope("https://www.googleapis.com/auth/drive.file"),
                    new Scope("https://www.googleapis.com/auth/drive.readonly")
                )
            )
            .setAccount(new Account(email, "com.google"))
            .build();
        AuthorizationResult result = Tasks.await(
            Identity.getAuthorizationClient(context).authorize(request),
            AUTHORIZATION_TIMEOUT_MILLIS,
            TimeUnit.MILLISECONDS
        );
        // A resolution is a screen to show, which cannot be done from here.
        if (result.hasResolution() || result.getAccessToken() == null) {
            throw new IOException(AUTHORIZATION_REQUIRED);
        }
        return result.getAccessToken();
    }

    private static void assertNotDeleted(String token, String id) throws Exception {
        HttpURLConnection connection = CloudHttp.open(token, FILES_URL + id + "?fields=trashed", "GET");
        try {
            CloudHttp.assertOk(connection, "Google Drive request");
            if (CloudHttp.readJson(connection.getInputStream()).optBoolean("trashed")) {
                throw new IOException("The Google Drive backup file is in the trash.");
            }
        } finally {
            connection.disconnect();
        }
    }

    private static void upload(String token, String id, byte[] data) throws IOException {
        HttpURLConnection session = CloudHttp.open(token, UPLOAD_URL + id + "?uploadType=resumable", "PATCH");
        String uploadUrl;
        try {
            session.setRequestProperty("X-Upload-Content-Type", "application/zip");
            session.setRequestProperty("X-Upload-Content-Length", String.valueOf(data.length));
            CloudHttp.send(session, "application/json", new byte[0]);
            CloudHttp.assertOk(session, "Google Drive upload");
            uploadUrl = session.getHeaderField("Location");
        } finally {
            session.disconnect();
        }
        if (uploadUrl == null) {
            throw new IOException("Google Drive did not return an upload URL.");
        }

        HttpURLConnection transfer = CloudHttp.open(token, uploadUrl, "PUT");
        try {
            CloudHttp.send(transfer, "application/zip", data);
            CloudHttp.assertOk(transfer, "Google Drive upload");
        } finally {
            transfer.disconnect();
        }
    }
}
