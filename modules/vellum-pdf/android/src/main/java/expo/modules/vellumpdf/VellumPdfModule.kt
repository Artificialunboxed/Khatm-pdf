package expo.modules.vellumpdf

import android.graphics.BitmapFactory
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.text.PDFTextStripper
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class VellumPdfModule : Module() {
  private fun file(uri: String) = File(requireNotNull(Uri.parse(uri).path))

  override fun definition() = ModuleDefinition {
    Name("VellumPdf")
    Function("deviceLanguage") { java.util.Locale.getDefault().toLanguageTag() }
    AsyncFunction("receive") { uri: String, target: String ->
      val context = requireNotNull(appContext.reactContext)
      val src = Uri.parse(uri)
      require(src.scheme == "content" && src.authority?.startsWith(context.packageName) == false)
      requireNotNull(context.contentResolver.openInputStream(src)).use { input ->
        file(target).outputStream().use { output ->
          val buffer = ByteArray(65536)
          var total = 0L
          while (true) {
            val count = input.read(buffer)
            if (count < 0) break
            total += count
            require(count > 0 && total <= 100L * 1024 * 1024)
            output.write(buffer, 0, count)
          }
        }
      }
      Unit
    }
    AsyncFunction("lines") { uri: String ->
      val bitmap = requireNotNull(BitmapFactory.decodeFile(file(uri).absolutePath))
      val reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      try {
        val text = Tasks.await(reader.process(InputImage.fromBitmap(bitmap,0)))
        val w = bitmap.width.toDouble()
        val h = bitmap.height.toDouble()
        text.textBlocks.flatMap { it.lines }.mapNotNull { line ->
          val box = line.boundingBox ?: return@mapNotNull null
          mapOf<String, Any>("text" to line.text, "xRatio" to box.left/w, "yRatio" to box.top/h, "wRatio" to box.width()/w, "hRatio" to box.height()/h)
        }
      } finally {
        reader.close()
        bitmap.recycle()
      }
    }
    AsyncFunction("recognize") { uri: String ->
      val bitmap = requireNotNull(BitmapFactory.decodeFile(file(uri).absolutePath))
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      try {
        Tasks.await(recognizer.process(InputImage.fromBitmap(bitmap, 0))).text
      } finally {
        recognizer.close()
        bitmap.recycle()
      }
    }
    AsyncFunction("text") { uri: String, limit: Int ->
      PDFBoxResourceLoader.init(requireNotNull(appContext.reactContext))
      PDDocument.load(file(uri)).use { doc ->
        require(doc.currentAccessPermission.canExtractContent())
        val out = StringBuilder()
        val stripper = PDFTextStripper()
        for (page in 1..doc.numberOfPages) {
          stripper.startPage = page
          stripper.endPage = page
          out.append(stripper.getText(doc))
          if (out.length >= limit) break
        }
        out.toString().take(limit)
      }
    }
    AsyncFunction("render") { uri: String, index: Int, target: String, jpg: Boolean, edge: Int, quality: Int ->
      PdfRenderer(ParcelFileDescriptor.open(file(uri), ParcelFileDescriptor.MODE_READ_ONLY)).use { pdf ->
        pdf.openPage(index).use { page ->
          val factor = edge.coerceIn(512, 3000).toDouble() / maxOf(page.width, page.height)
          val image = Bitmap.createBitmap((page.width * factor).toInt(), (page.height * factor).toInt(), Bitmap.Config.ARGB_8888)
          try {
            image.eraseColor(Color.WHITE)
            page.render(image, null, null, PdfRenderer.Page.RENDER_MODE_FOR_PRINT)
            file(target).outputStream().use { stream ->
              check(image.compress(if (jpg) Bitmap.CompressFormat.JPEG else Bitmap.CompressFormat.PNG, quality.coerceIn(1, 100), stream))
            }
          } finally { image.recycle() }
        }
      }
    }
  }
}
