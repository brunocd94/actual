package org.myfinances;

import android.content.Context;
import android.view.View;
import android.view.inputmethod.InputMethodManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Opens the keyboard for the field the web app has already focused. The web
// view only does that by itself when the focus comes from a touch.
@CapacitorPlugin(name = "SoftKeyboard")
public class SoftKeyboardPlugin extends Plugin {

    @PluginMethod
    public void show(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            View webView = getBridge().getWebView();
            webView.requestFocus();
            InputMethodManager input = (InputMethodManager) getContext().getSystemService(Context.INPUT_METHOD_SERVICE);
            input.showSoftInput(webView, InputMethodManager.SHOW_IMPLICIT);
            call.resolve();
        });
    }
}
