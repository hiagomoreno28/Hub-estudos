package io.github.hiagomoreno28.estudos;

import android.app.Activity;
import android.content.*;
import android.content.pm.*;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.util.Log;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.JSONObject;

/** Mostra o app, que vai inteiro em assets/, e dá a ele o que a página não alcança: arquivos, avisos, leitura de print e outros apps. */
public class Principal extends Activity {
  static final String ORIGEM = "https://appassets.androidplatform.net/", GRAN = "https://www.grancursosonline.com.br/";
  static final int ESCOLHER = 1, SALVAR = 2, PRINT = 3, PDF = 4, LIMITE = 64 << 20;
  WebView web;
  ValueCallback<Uri[]> escolha;
  String paraSalvar;
  final List<String> fila = new ArrayList<>(); // chamadas à página que esperam ela abrir
  boolean pronta;
  SharedPreferences pdfs, estado;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    pdfs = getSharedPreferences("pdfs", MODE_PRIVATE);
    estado = getSharedPreferences("estado", MODE_PRIVATE);
    web = new WebView(this);
    web.setBackgroundColor(getColor(R.color.fundo));
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100);
    web.addJavascriptInterface(new Ponte(), "Nativo");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return arquivo(r.getUrl()); }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !r.getUrl().toString().startsWith(ORIGEM); }
      @Override public void onPageFinished(WebView v, String u) { pronta = true; for (String js : fila) web.evaluateJavascript(js, null); fila.clear(); }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (escolha != null) escolha.onReceiveValue(null);
        escolha = cb;
        if (abre(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), ESCOLHER)) return true;
        escolha = null;
        return false;
      }
    });
    setContentView(web);
    if (b == null) recebe(getIntent());
    web.loadUrl(ORIGEM);
  }

  @Override protected void onDestroy() { super.onDestroy(); web.destroy(); }

  @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); chama("tema", ""); }

  WebResourceResponse arquivo(Uri u) {
    String n = u.toString().startsWith(ORIGEM) ? u.getPath().substring(1) : "?";
    if (n.isEmpty()) n = "index.html";
    String t = n.endsWith(".html") ? "text/html" : n.endsWith(".css") ? "text/css" : n.endsWith(".js") ? "text/javascript" : "font/woff2";
    try {
      return new WebResourceResponse(t, t.startsWith("text") ? "utf-8" : null, getAssets().open(n));
    } catch (IOException e) {
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
    }
  }

  /** Chama nativo.nome(arg) na página, agora ou assim que ela abrir. */
  void chama(String nome, String arg) {
    String js = "nativo." + nome + "(" + arg + ")";
    if (pronta) web.evaluateJavascript(js, null); else fila.add(js);
  }

  boolean abre(Intent i, int codigo) {
    try { startActivityForResult(i, codigo); return true; }
    catch (ActivityNotFoundException e) { avisa("Nenhum app de arquivos encontrado."); return false; }
  }

  void avisa(String m) { Toast.makeText(this, m, Toast.LENGTH_LONG).show(); }

  @Override protected void onActivityResult(int codigo, int ok, Intent i) {
    Uri u = ok == RESULT_OK && i != null ? i.getData() : null;
    if (codigo == ESCOLHER && escolha != null) {
      escolha.onReceiveValue(u == null ? null : new Uri[] {u});
      escolha = null;
    }
    if (codigo == SALVAR) {
      if (u != null && paraSalvar != null) {
        try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) {
          o.write(paraSalvar.getBytes(StandardCharsets.UTF_8));
          o.close();
          chama("salvou", "");
        } catch (Exception e) { avisa("Não consegui salvar o arquivo."); }
      } else if (u != null) avisa("O backup não foi salvo. Tente de novo.");
      paraSalvar = null;
    }
    if (u == null) return;
    if (codigo == PRINT) le(u);
    if (codigo == PDF) {
      String k = estado.getString("pdf", null);
      if (k == null) return;
      try { getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (SecurityException e) { /* vale até reiniciar */ }
      pdfs.edit().putString(k, u.toString()).apply();
      chama("pdf", "");
      mostraPdf(u);
    }
  }

  void le(Uri u) {
    avisa("Lendo o print…");
    Leitor.le(getApplicationContext(), u, o -> runOnUiThread(() -> chama("print", o.toString())));
  }

  void escolhePdf(String k) {
    estado.edit().putString("pdf", k).apply();
    abre(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf"), PDF);
  }

  /** Abre no leitor de PDF, ao lado do hub quando a tela permite. */
  void mostraPdf(Uri u) {
    lado(new Intent(Intent.ACTION_VIEW).setDataAndType(u, "application/pdf").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "Instale um leitor de PDF para abrir este arquivo.");
  }

  boolean lado(Intent i, String erro) {
    try { startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_LAUNCH_ADJACENT)); return true; }
    catch (ActivityNotFoundException | SecurityException e) { avisa(erro); return false; }
  }

  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); recebe(i); }

  /** Print ou backup vindo de outro app. */
  void recebe(Intent i) {
    if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
    boolean envia = Intent.ACTION_SEND.equals(i.getAction());
    if (!envia && !Intent.ACTION_VIEW.equals(i.getAction())) return;
    Uri u = envia ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM) : i.getData();
    if (u == null || !"content".equals(u.getScheme())) return;
    if (i.getType() != null && i.getType().startsWith("image/")) { le(u); return; }
    try (InputStream e = getContentResolver().openInputStream(u)) {
      ByteArrayOutputStream o = new ByteArrayOutputStream();
      byte[] p = new byte[65536];
      for (int n; (n = e.read(p)) > 0; ) {
        o.write(p, 0, n);
        if (o.size() > LIMITE) { avisa("Arquivo grande demais."); return; }
      }
      chama("arquivo", JSONObject.quote(o.toString("UTF-8")));
    } catch (Exception e) { Log.w("estudos", "arquivo recebido", e); avisa("Não consegui ler o arquivo."); }
  }

  @Override public void onBackPressed() {
    web.evaluateJavascript("nativo.voltar()", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
  }

  @Override public void onRequestPermissionsResult(int codigo, String[] p, int[] r) {
    if (r.length > 0 && r[0] != PackageManager.PERMISSION_GRANTED) avisa("Sem a permissão de notificações, o Pomodoro não avisa com som.");
  }

  /** Chamado pela página como Nativo.*, fora da thread da tela. */
  class Ponte {
    @JavascriptInterface public void compartilhar(String nome, String texto) {
      runOnUiThread(() -> {
        try {
          Uri u = Arquivos.guarda(Principal.this, nome, texto);
          Intent i = new Intent(Intent.ACTION_SEND).setType("application/json").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
          i.setClipData(ClipData.newRawUri(nome, u));
          startActivity(Intent.createChooser(i, null).putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, new ComponentName[] {getComponentName()}));
        } catch (Exception e) { avisa("Não consegui compartilhar. Use Salvar arquivo no tablet."); }
      });
    }
    @JavascriptInterface public void salvar(String nome, String texto) {
      runOnUiThread(() -> {
        paraSalvar = texto;
        abre(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, nome), SALVAR);
      });
    }
    @JavascriptInterface public void escolherPrint() {
      runOnUiThread(() -> abre(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), PRINT));
    }
    @JavascriptInterface public void alarmes(String lista) {
      runOnUiThread(() -> {
        try { Aviso.marca(Principal.this, lista); } catch (Exception e) { avisa("Não consegui marcar o aviso do Pomodoro."); }
        if (Build.VERSION.SDK_INT >= 33 && lista.length() > 2 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED)
          requestPermissions(new String[] {"android.permission.POST_NOTIFICATIONS"}, 1);
      });
    }
    @JavascriptInterface public void telaLigada(boolean sim) {
      runOnUiThread(() -> { if (sim) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
    }
    @JavascriptInterface public boolean noite() {
      return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }
    @JavascriptInterface public void tema(boolean escuro) {
      runOnUiThread(() -> {
        int cor = Color.parseColor(escuro ? "#141415" : "#f6f6f4"), claro = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        web.setBackgroundColor(cor);
        getWindow().setStatusBarColor(cor);
        getWindow().setNavigationBarColor(cor);
        View d = getWindow().getDecorView();
        d.setSystemUiVisibility(escuro ? d.getSystemUiVisibility() & ~claro : d.getSystemUiVisibility() | claro);
      });
    }
    @JavascriptInterface public boolean temPdf(String k) { return pdfs.contains(k); }
    @JavascriptInterface public void trocarPdf(String k) { runOnUiThread(() -> escolhePdf(k)); }
    @JavascriptInterface public void abrirPdf(String k) {
      runOnUiThread(() -> {
        String g = pdfs.getString(k, null);
        if (g == null) { escolhePdf(k); return; }
        Uri u = Uri.parse(g);
        try (ParcelFileDescriptor f = getContentResolver().openFileDescriptor(u, "r")) { mostraPdf(u); }
        catch (Exception e) { avisa("O PDF saiu do lugar. Escolha de novo."); escolhePdf(k); }
      });
    }
    @JavascriptInterface public void abrirGran() {
      runOnUiThread(() -> {
        PackageManager pm = getPackageManager();
        for (ResolveInfo r : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)) {
          if (!r.loadLabel(pm).toString().toLowerCase(Locale.ROOT).matches(".*\\bgran\\b.*")) continue;
          Intent i = pm.getLaunchIntentForPackage(r.activityInfo.packageName);
          if (i != null) { lado(i, "Não consegui abrir o Gran."); return; }
        }
        lado(new Intent(Intent.ACTION_VIEW, Uri.parse(GRAN)), "Não achei o app do Gran nem um navegador.");
      });
    }
    @JavascriptInterface public void toque() { runOnUiThread(() -> web.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)); }
  }
}
