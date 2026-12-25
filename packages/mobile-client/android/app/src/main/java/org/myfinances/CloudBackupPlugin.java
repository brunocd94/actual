package org.myfinances;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/** Hands the web app's backup to {@link CloudBackupWorker}. */
@CapacitorPlugin(name = "CloudBackup")
public class CloudBackupPlugin extends Plugin {

    @PluginMethod
    public void stage(PluginCall call) {
        String provider = call.getString("provider");
        String account = call.getString("account");
        String fileId = call.getString("fileId");
        String hash = call.getString("hash");
        String data = call.getString("data");
        if (provider == null || account == null || fileId == null || hash == null || data == null) {
            call.reject("The provider, account, file, hash and data of the backup are required.");
            return;
        }

        Context context = getContext();
        File archive = CloudBackupStore.archive(context);
        File partial = new File(archive.getPath() + ".partial");
        try (OutputStream output = new FileOutputStream(partial)) {
            output.write(Base64.decode(data, Base64.DEFAULT));
        } catch (IOException | IllegalArgumentException error) {
            call.reject("Could not save the backup copy: " + error.getMessage());
            return;
        }
        // Replaced in one step, so a backup never reads half a file.
        if (!partial.renameTo(archive)) {
            call.reject("Could not replace the backup copy.");
            return;
        }

        SharedPreferences.Editor editor = CloudBackupStore.preferences(context)
            .edit()
            .putString(CloudBackupStore.PROVIDER, provider)
            .putString(CloudBackupStore.ACCOUNT, account)
            .putString(CloudBackupStore.FILE_ID, fileId)
            .putString(CloudBackupStore.HASH, hash);
        if (Boolean.TRUE.equals(call.getBoolean("isUploaded"))) {
            editor.putString(CloudBackupStore.UPLOADED_HASH, hash).remove(CloudBackupStore.ERROR);
        }
        editor.apply();
        CloudBackupWorker.schedule(context);
        call.resolve();
    }

    /** What the background backup did. An error is reported only once. */
    @PluginMethod
    public void status(PluginCall call) {
        SharedPreferences preferences = CloudBackupStore.preferences(getContext());
        JSObject response = new JSObject();
        response.put("uploadedAt", preferences.getLong(CloudBackupStore.UPLOADED_AT, 0));
        response.put("uploadedHash", preferences.getString(CloudBackupStore.UPLOADED_HASH, null));
        response.put("error", preferences.getString(CloudBackupStore.ERROR, null));
        preferences.edit().remove(CloudBackupStore.ERROR).apply();
        call.resolve(response);
    }

    @PluginMethod
    public void clear(PluginCall call) {
        Context context = getContext();
        CloudBackupWorker.cancel(context);
        CloudBackupStore.preferences(context).edit().clear().apply();
        File archive = CloudBackupStore.archive(context);
        if (archive.exists() && !archive.delete()) {
            call.reject("Could not delete the backup copy.");
            return;
        }
        call.resolve();
    }
}
