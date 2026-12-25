package org.myfinances;

import android.content.Context;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

class OneDriveProvider implements CloudProvider {

    static final String NAME = "microsoft";

    private static final String ITEMS_URL = "https://graph.microsoft.com/v1.0/me/drive/items/";

    @Override
    public void replace(Context context, String account, String fileId, byte[] data) throws Exception {
        String token = MicrosoftTokens.accessToken(context);
        String uploadUrl;
        HttpURLConnection session = CloudHttp.open(
            token,
            ITEMS_URL + URLEncoder.encode(fileId, "UTF-8") + "/createUploadSession",
            "POST"
        );
        try {
            CloudHttp.send(session, "application/json", "{}".getBytes(StandardCharsets.UTF_8));
            // A deleted file is not found, so it is never brought back.
            CloudHttp.assertOk(session, "OneDrive upload");
            uploadUrl = CloudHttp.readJson(session.getInputStream()).optString("uploadUrl");
        } finally {
            session.disconnect();
        }
        if (uploadUrl.isEmpty()) {
            throw new IOException("OneDrive did not return an upload URL.");
        }

        HttpURLConnection transfer = CloudHttp.open(null, uploadUrl, "PUT");
        try {
            transfer.setRequestProperty("Content-Range", "bytes 0-" + (data.length - 1) + "/" + data.length);
            CloudHttp.send(transfer, "application/zip", data);
            CloudHttp.assertOk(transfer, "OneDrive upload");
        } finally {
            transfer.disconnect();
        }
    }
}
