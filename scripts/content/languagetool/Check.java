import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import org.languagetool.JLanguageTool;
import org.languagetool.Languages;
import org.languagetool.rules.RuleMatch;

/** Đọc các dòng "vị trí<TAB>câu tiếng Anh", in ra lỗi ngữ pháp LanguageTool tìm thấy. */
public class Check {
  public static void main(String[] args) throws Exception {
    JLanguageTool tool = new JLanguageTool(Languages.getLanguageForShortCode("en-US"));
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
    PrintStream out = new PrintStream(System.out, true, StandardCharsets.UTF_8);
    int sentences = 0;
    for (String line; (line = in.readLine()) != null; sentences++) {
      String[] parts = line.split("\t", 2);
      for (RuleMatch m : tool.check(parts[1])) {
        String found = parts[1].substring(m.getFromPos(), m.getToPos());
        out.println(parts[0] + "\t" + m.getRule().getId() + "\t[" + found + "] " + m.getMessage() + "\t" + parts[1]);
      }
    }
    out.println("Đã kiểm tra " + sentences + " câu.");
  }
}
