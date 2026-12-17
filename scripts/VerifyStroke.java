import java.awt.image.BufferedImage;
import java.io.File;
import javax.imageio.ImageIO;

/** Compare captures of the white signature pad before and after a horizontal drag. */
class VerifyStroke {
    public static void main(String[] args) throws Exception {
        BufferedImage before = ImageIO.read(new File("screens/insert.png"));
        BufferedImage after = ImageIO.read(new File("screens/ink.png"));
        int x1 = Integer.parseInt(args[0]), x2 = Integer.parseInt(args[1]), y = Integer.parseInt(args[2]);
        int ink = 0, gap = 0, longestGap = 0;
        for (int x = x1 + 20; x < x2 - 20; x++) {
            boolean drawn = false;
            for (int row = y - 12; row <= y + 12; row++) {
                int oldRed = before.getRGB(x,row) >>> 16 & 255;
                int red = after.getRGB(x,row) >>> 16 & 255;
                if (oldRed > 225 && red < 130) drawn = true;
            }
            if (drawn) { ink++; gap = 0; }
            else { gap++; longestGap = Math.max(longestGap,gap); }
        }
        double coverage = ink / (double)(x2-x1-40);
        System.out.println("::notice::Signature coverage " + coverage + ", largest gap " + longestGap);
        if (coverage < 0.95 || longestGap > 15)
            throw new IllegalStateException("Discontinuous stroke or signature pad not visible");
    }
}
