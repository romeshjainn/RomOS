package app.romos.workspace;

import android.view.WindowManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ScreenSecurity")
public class ScreenSecurityPlugin extends Plugin {
    @PluginMethod
    public void setAllowScreenshots(PluginCall call) {
        boolean allow = Boolean.TRUE.equals(call.getBoolean("allow", false));
        getActivity().runOnUiThread(() -> {
            if (allow) {
                getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            } else {
                getActivity().getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
            }
            call.resolve();
        });
    }
}
