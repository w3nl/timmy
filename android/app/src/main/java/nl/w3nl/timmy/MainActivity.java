package nl.w3nl.timmy;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.AssetManager;
import android.content.res.Configuration;
import android.hardware.input.InputManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;

import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;
import android.view.InputDevice;
import android.view.InputEvent;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;


/**
 * Timmy on Android (phone, tablet, Chromebook).
 *
 * The game is inside the app (assets/game, put there by the workflow "Build the Android app") and is loaded from an
 * https address, so saving (localStorage) works and no internet is needed.
 *
 * A controller is passed on by the app itself as window.__nativePad, in the standard layout that js/main.js reads,
 * because the WebView does not pass on the Gamepad API on every device. The Back button (and the back gesture) asks
 * the game for one step back (window.appBack); on the title screen the app closes. Links to other sites open in the browser.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/assets/game/index.html";

    private WebView web;
    // A D-pad can come as keys or as a "hat" axis: each keeps its own state, the game gets both together.
    private final boolean[] keyButtons = new boolean[17];
    private final boolean[] hatButtons = new boolean[17];
    private final boolean[] buttons = new boolean[17];
    private final int[] presses = new int[17];
    private final float[] axes = new float[4];
    private String lastPad = "";
    private boolean padQueued = false;
    private InputManager inputs;
    private OnBackInvokedCallback backCallback;

    /** A controller that goes away (unplugged, switched off) leaves nothing held: no stick that keeps Timmy walking. */
    private final InputManager.InputDeviceListener devices = new InputManager.InputDeviceListener() {
        @Override public void onInputDeviceAdded(int id) { }
        @Override public void onInputDeviceChanged(int id) { }
        @Override public void onInputDeviceRemoved(int id) { releaseAll(); }
    };

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        // the game comes from asset() over https: no file:// or content:// pages
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return asset(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (HOST.equals(url.getHost())) return false;
                // the source code and the licence: in the browser, not in the game
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (ActivityNotFoundException e) {
                    // no browser: stay in the game
                }
                return true;
            }
        });
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        setContentView(web);
        hideSystemBars();
        // On a television (Google TV, Android TV) the game shows the remote's controls and a tip to connect a controller
        UiModeManager ui = (UiModeManager) getSystemService(UI_MODE_SERVICE);
        boolean tv = ui != null && ui.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION;
        if (state == null) web.loadUrl(tv ? START + "?tv=1" : START);
        else web.restoreState(state);
        web.requestFocus();

        inputs = (InputManager) getSystemService(INPUT_SERVICE);
        inputs.registerInputDeviceListener(devices, null);
        // Android 13 and newer: Back (the button and the gesture) comes here, not as KEYCODE_BACK in dispatchKeyEvent
        // (from Android 16 on always, with predictive back).
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            backCallback = this::goBack;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCallback);
        }
    }

    /**
     * The game's files from the app's assets, at https://appassets.androidplatform.net/assets/... (a secure origin, so
     * localStorage works). This is what the AndroidX WebViewAssetLoader did; done here so the app needs no library and
     * R8 can shrink, optimise and rename all of its code. Anything else (another host, another path) goes to the network.
     */
    private WebResourceResponse asset(Uri url) {
        if (!"https".equals(url.getScheme()) || !HOST.equals(url.getHost())) return null;
        String path = url.getPath();
        if (path == null || !path.startsWith("/assets/")) return null;
        String name = path.substring("/assets/".length());
        if (name.isEmpty() || name.contains("..")) return missing();
        try {
            InputStream in = getAssets().open(name, AssetManager.ACCESS_STREAMING);
            String mime = mimeType(name);
            // text in UTF-8 (the game's texts hold emoji and accents); images are bytes
            return new WebResourceResponse(mime, mime.startsWith("image/") ? null : "utf-8", in);
        } catch (IOException e) {
            return missing();
        }
    }

    /** A file the app does not hold: a real 404, so the game and the console see it as not found. */
    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
    }

    /** The MIME type by file extension; a script must be text/javascript or the WebView will not run it. */
    private static String mimeType(String name) {
        int dot = name.lastIndexOf('.');
        int slash = name.lastIndexOf('/');
        String ext = dot <= slash ? "" : name.substring(dot + 1).toLowerCase(Locale.ROOT);
        switch (ext) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "ico": return "image/x-icon";
            case "": return "text/plain"; // LICENSE
            default:
                String type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                return type != null ? type : "application/octet-stream";
        }
    }

    /** Back: the game takes one step back; on the title screen the app closes. */
    private void goBack() {
        web.evaluateJavascript("window.appBack ? window.appBack() : false", value -> {
            if (!"true".equals(value)) finish();
        });
    }

    private void releaseAll() {
        java.util.Arrays.fill(keyButtons, false);
        java.util.Arrays.fill(hatButtons, false);
        java.util.Arrays.fill(axes, 0);
        combine();
        sendPad();
    }

    /** The buttons the game sees: a key or the hat; a new press is counted when a button goes from up to down. */
    private void combine() {
        for (int i = 0; i < buttons.length; i++) {
            boolean on = keyButtons[i] || hatButtons[i];
            if (on && !buttons[i]) presses[i]++;
            buttons[i] = on;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    @Override
    protected void onPause() {
        super.onPause();
        releaseAll(); // nothing stays held while another app is in front
        // Another app in front: the WebView stops its timers, and the game hears the page is hidden (it pauses, the sound stops).
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    private static boolean fromController(InputEvent e) {
        int src = e.getSource();
        return (src & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD
                || (src & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK;
    }

    /** An Android button as the button in the standard layout (as js/main.js reads it), or -1. */
    private static int standardButton(int keyCode) {
        switch (keyCode) {
            case KeyEvent.KEYCODE_BUTTON_A: return 0;      // A: jump, choose
            case KeyEvent.KEYCODE_BUTTON_B: return 1;      // B: run, back
            case KeyEvent.KEYCODE_BUTTON_X: return 2;      // X: run
            case KeyEvent.KEYCODE_BUTTON_Y: return 3;      // Y: use the tool
            case KeyEvent.KEYCODE_BUTTON_L1: return 4;     // LB: the tool wheel
            case KeyEvent.KEYCODE_BUTTON_R1: return 5;     // RB: the next tool
            case KeyEvent.KEYCODE_BUTTON_L2: return 6;     // LT: jump (as A)
            case KeyEvent.KEYCODE_BUTTON_R2: return 7;     // RT: use the tool (as Y)
            case KeyEvent.KEYCODE_BUTTON_SELECT: return 8;
            case KeyEvent.KEYCODE_BUTTON_START: return 9;  // Start: pause
            case KeyEvent.KEYCODE_DPAD_UP: return 12;
            case KeyEvent.KEYCODE_DPAD_DOWN: return 13;
            case KeyEvent.KEYCODE_DPAD_LEFT: return 14;
            case KeyEvent.KEYCODE_DPAD_RIGHT: return 15;
            default: return -1;
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        boolean down = e.getAction() == KeyEvent.ACTION_DOWN;
        // Back before Android 13 (from 13 on it goes to the OnBackInvokedCallback)
        if (e.getKeyCode() == KeyEvent.KEYCODE_BACK && backCallback == null) {
            if (!down && e.getRepeatCount() == 0) goBack();
            return true;
        }
        if (fromController(e)) {
            int b = standardButton(e.getKeyCode());
            if (b >= 0) {
                if (keyButtons[b] != down) { keyButtons[b] = down; combine(); sendPad(); }
                return true;
            }
        }
        return super.dispatchKeyEvent(e);
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if (fromController(e) && e.getAction() == MotionEvent.ACTION_MOVE) {
            axes[0] = e.getAxisValue(MotionEvent.AXIS_X);
            axes[1] = e.getAxisValue(MotionEvent.AXIS_Y);
            axes[2] = e.getAxisValue(MotionEvent.AXIS_Z);
            axes[3] = e.getAxisValue(MotionEvent.AXIS_RZ);
            // the D-pad of many controllers comes in as a "hat" axis
            float hx = e.getAxisValue(MotionEvent.AXIS_HAT_X), hy = e.getAxisValue(MotionEvent.AXIS_HAT_Y);
            hatButtons[14] = hx < -.5f; hatButtons[15] = hx > .5f; hatButtons[12] = hy < -.5f; hatButtons[13] = hy > .5f;
            // the triggers of many controllers come in only as axes (some as brake and gas): pressed past halfway
            hatButtons[6] = Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE)) > .5f;
            hatButtons[7] = Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS)) > .5f;
            combine();
            sendPad();
            return true;
        }
        return super.dispatchGenericMotionEvent(e);
    }

    /** Send the controller to the game at most once per frame: a stick gives hundreds of small moves a second. */
    private void sendPad() {
        if (padQueued) return;
        padQueued = true;
        web.postOnAnimation(this::flushPad);
    }

    private void flushPad() {
        padQueued = false;
        StringBuilder js = new StringBuilder("window.__nativePad={buttons:[");
        for (int i = 0; i < buttons.length; i++) js.append(i > 0 ? "," : "").append(buttons[i] ? 1 : 0);
        js.append("],presses:[");
        for (int i = 0; i < presses.length; i++) js.append(i > 0 ? "," : "").append(presses[i]);
        js.append("],axes:[");
        for (int i = 0; i < axes.length; i++) {
            float a = Float.isNaN(axes[i]) ? 0 : Math.round(axes[i] * 100) / 100f; // rounded: no noise
            js.append(i > 0 ? "," : "").append(a);
        }
        js.append("]};");
        String out = js.toString();
        if (out.equals(lastPad)) return; // nothing changed
        lastPad = out;
        web.evaluateJavascript(out, null);
    }

    @Override
    protected void onDestroy() {
        if (inputs != null) inputs.unregisterInputDeviceListener(devices);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && backCallback != null)
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backCallback);
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
