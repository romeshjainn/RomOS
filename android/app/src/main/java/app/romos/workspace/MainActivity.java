package app.romos.workspace;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.PluginHandle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ScreenSecurityPlugin.class);
        registerPlugin(ShareTargetPlugin.class);
        super.onCreate(savedInstanceState);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
        ShareTargetPlugin.handleIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        ShareTargetPlugin.handleIntent(intent);
        PluginHandle handle = getBridge().getPlugin("ShareTarget");
        if (handle != null) ((ShareTargetPlugin) handle.getInstance()).deliver();
    }
}
