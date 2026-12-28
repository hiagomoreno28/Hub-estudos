package io.github.hiagomoreno28.estudos;

import android.content.Context;
import android.graphics.*;
import android.net.Uri;
import android.util.*;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.*;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.ByteArrayOutputStream;
import java.util.function.Consumer;
import org.json.*;

/** Lê o texto de um print no próprio tablet e devolve as linhas com a posição, junto da imagem reduzida. */
class Leitor {
  static final int LER = 2400, VER = 1100;

  static void le(Context c, Uri u, Consumer<JSONObject> pronto) {
    new Thread(() -> {
      try {
        Bitmap b = ImageDecoder.decodeBitmap(ImageDecoder.createSource(c.getContentResolver(), u), (d, info, s) -> {
          d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
          int w = info.getSize().getWidth(), h = info.getSize().getHeight();
          float k = Math.min(1f, LER / (float) Math.max(w, h));
          d.setTargetSize(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
        });
        String img = reduz(b);
        TextRecognizer r = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        r.process(InputImage.fromBitmap(b, 0))
            .addOnSuccessListener(t -> pronto.accept(resposta(b, img, t)))
            .addOnFailureListener(e -> pronto.accept(erro()))
            .addOnCompleteListener(t -> r.close());
      } catch (Exception | OutOfMemoryError e) { Log.w("estudos", "print", e); pronto.accept(erro()); }
    }).start();
  }

  static String reduz(Bitmap b) {
    float k = Math.min(1f, VER / (float) Math.max(b.getWidth(), b.getHeight()));
    Bitmap m = Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * k)), Math.max(1, Math.round(b.getHeight() * k)), true);
    ByteArrayOutputStream o = new ByteArrayOutputStream();
    m.compress(Bitmap.CompressFormat.JPEG, 82, o);
    return "data:image/jpeg;base64," + Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP);
  }

  static JSONObject resposta(Bitmap b, String img, Text t) {
    try {
      JSONArray l = new JSONArray();
      for (Text.TextBlock bl : t.getTextBlocks()) for (Text.Line x : bl.getLines()) {
        Rect r = x.getBoundingBox();
        if (r != null) l.put(new JSONObject().put("t", x.getText()).put("x", r.left).put("y", r.top).put("w", r.width()).put("h", r.height()));
      }
      return new JSONObject().put("img", img).put("w", b.getWidth()).put("h", b.getHeight()).put("linhas", l);
    } catch (JSONException e) { return erro(); }
  }

  static JSONObject erro() {
    try { return new JSONObject().put("erro", "Não consegui ler essa imagem."); } catch (JSONException e) { throw new IllegalStateException(e); }
  }
}
