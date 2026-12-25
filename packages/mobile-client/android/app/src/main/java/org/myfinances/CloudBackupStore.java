package org.myfinances;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.File;

/** The copy of the backup waiting to be sent, and what happened to it. */
final class CloudBackupStore {

    static final String PROVIDER = "provider";
    static final String ACCOUNT = "account";
    static final String FILE_ID = "fileId";
    static final String HASH = "hash";
    static final String UPLOADED_HASH = "uploadedHash";
    static final String UPLOADED_AT = "uploadedAt";
    static final String ERROR = "error";

    private CloudBackupStore() {}

    static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("cloud-backup", Context.MODE_PRIVATE);
    }

    /** Kept out of Android's own device backup. */
    static File archive(Context context) {
        return new File(context.getNoBackupFilesDir(), "cloud-backup.zip");
    }
}
