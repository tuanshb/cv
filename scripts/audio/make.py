"""Tạo giọng đọc sẵn cho các bài học bằng Kokoro (mô hình mở, giấy phép Apache 2.0).

Cài một lần:
    pip install kokoro-onnx soundfile
    Tải kokoro-v1.0.int8.onnx và voices-v1.0.bin từ
    https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0

Chạy ở thư mục gốc của repo, sau khi thêm hoặc sửa bài học:
    npx tsx scripts/audio/list.ts | python scripts/audio/make.py <thư mục chứa mô hình>
    npm run data
Thêm --prune để xoá gói của những bài không còn trong danh sách.

Chỉ tạo câu mới hoặc câu đã sửa. Định dạng gói mô tả ở src/lib/audio-pack.ts.
"""

import io
import json
import re
import struct
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
import onnxruntime as ort
import soundfile as sf
from kokoro_onnx import Kokoro

VOICES = {"female": "af_heart", "male": "am_michael"}
OUT = Path("public/audio")
RESPELL = "--respell" in sys.argv
# Chỗ bộ đọc phát âm sai, viết lại theo âm cần đọc. Chủ yếu là chữ có hai cách đọc: động từ close /z/
# và tính từ close /s/, read hiện tại và quá khứ. Thêm mẫu mới thì chạy
# make.py với --respell để đọc lại những câu khớp mẫu trong bài đã có giọng.
SPOKEN = [
    (r"\bstamp/stomp\b", "stamp or stomp"),
    (r"\b2fer", "twofer"),
    # Tính từ minute (nhỏ li ti) đọc khác danh từ minute (phút)
    (r"(?i)\bminute (?=amount|crack|details?\b|flaw|differences)", "my newt "),
    # Giờ, năm và số điện thoại: bộ đọc nói "eight zero zero", "one thousand eight hundred ninety"
    (r"\b(\d{1,2}):00\b", r"\1 o'clock"),
    (r"\b(\d{1,2}):(\d\d)\b", r"\1 \2"),
    (r"\b911\b", "nine one one"),
    (r"\bextension 204\b", "extension two oh four"),
    (r"\b(1\d)60s\b", r"\1 sixties"),
    (r"\b(1\d)70s\b", r"\1 seventies"),
    (r"\b(1\d)0([1-9])\b", r"\1 oh \2"),
    (r"\b(1[1-9])([1-9]\d)\b", r"\1 \2"),
    (r"\b20([2-9]\d)\b", r"20 \1"),
    # Chữ có hai cách đọc trong Vocab 5000 (dò bằng bộ phiên âm của Kokoro)
    (r"^live$", "liv"),
    (r"\b(grandparents|Lions|Turtles) live\b", r"\1 liv"),
    (r"\bex-husband lives\b", "ex-husband livs"),
    (r"\bTear the paper\b", "Tare the paper"),
    (r"\bUse (?=[a-z])", "Yooze "),
    (r"\b(Farmers|Hybrids|bulbs|Doctors|They|[Pp]eople|Bats|kids|children) use\b", r"\1 yooze"),
    (r"\b(She|He|newscaster) read (?=the (letter|headlines))", r"\1 red "),
    (r"\bI read (?=an article|the entire book|a big chunk|standing up)", "I red "),
    (r"\bnever read it\b", "never red it"),
    (r"\b(strong|best|an|devil's) advocate\b", r"\1 advocut"),
    (r"\bneed advocates\b", "need advocuts"),
    (r"\bstories conflict\b", "stories conflikt"),
    (r"\b(essay|author|trim|jacket|voice) contrasts\b", r"\1 con trasts"),
    (r"\band contrast the\b", "and con trast the"),
    (r"\b(I'm|felt|looks) content\b", r"\1 contennt"),
    (r"\bExperts estimate\b", "Experts estimait"),
    (r"\bapplying to graduate school\b", "applying to graduit school"),
    (r"\ba duplicate of\b", "a dooplikit of"),
    (r"\bpermits street\b", "permitts street"),
    (r"\blaw permits\b", "law permitts"),
    (r"\bguards permit\b", "guards permitt"),
    (r"\bregularly live\b", "regularly liv"),
    (r"\b(aunt read my|We read each)\b", lambda m: m[0].replace("read", "red")),
    (r"\bSeparate the\b", "Sepparayt the"),
    (r"\bcousins live far\b", "cousins liv far"),
    (r"\bhere live off\b", "here liv off"),
    (r"\b(students|Females) live (?=on campus|longer)", r"\1 liv "),
    (r"\bAlways use protection\b", "Always yooze protection"),
    (r"\bAds use\b", "Ads yooze"),
    (r"\boften use social\b", "often yooze social"),
    (r"\bfeed updates every\b", "feed updaits every"),
    (r"^coordinate$", "co-ordinayt"),
    (r"\bteams coordinate\b", "teams co-ordinayt"),
    (r"\bLet's coordinate\b", "Let's co-ordinayt"),
    (r"\bBanks close\b", "Banks cloze"),
    (r"\bExport the file\b", "Exporrt the file"),
    (r"\bfarm exports\b", "farm exporrts"),
    (r"\bCheap imports\b", "Cheap im ports"),
    (r"\bresolution is to read\b", "resolution is to reed"),
    (r"\bseems content\b", "seems contennt"),
    (r"\bflights use\b", "flights yooze"),
    (r"\bbest friend lives\b", "best friend livs"),
    (r"\bcorrespondent is live\b", "correspondent is lyve"),
    (r"\bShe read from a selection\b", "She red from a selection"),
    (r"\bsect lives\b", "sect livs"),
    (r"\bImports from Asia\b", "Im ports from Asia"),
    (r"\boil imports\b", "oil im ports"),
    (r"\bimport tax\b", "im port tax"),
    (r"\bwine is an import\b", "wine is an im port"),
    (r"\bImports are cheaper\b", "Im ports are cheaper"),
    (r"\bbanned imports of ivory\b", "banned im ports of ivory"),
    (r"\bBrazil exports\b", "Brazil exporrts"),
    (r"\bauthor himself read to us\b", "author himself red to us"),
    (r"\b(A|a) delegate\b", r"\1 delligget"),
    (r"\b(Convention|hundred|The) delegates\b", r"\1 delliggets"),
    (r"\bLead is denser\b", "Led is denser"),
    (r"\b([Dd]on't) insult\b", r"\1 insullt"),
    (r"\bSlowly increase\b", "Slowly in crease"),
    (r"\b(Risk|users|Stress|Smoking) increases\b", r"\1 in creases"),
    (r"\bcan increase\b", "can in crease"),
    (r"\b[Pp]oet read\b", "poet red"),
    (r"\bgreat content\b", "great kahntent"),
    (r"\bcountry exports\b", "country exporrts"),
    (r"^elaborate$|(?<=nothing )elaborate\b|(?<=wasn't )elaborate\b|(?<=was not )elaborate\b|\belaborate(?= meals)", "elabberit"),
    (r"\blevels of lead\b", "levels of Led"),
    (r"^(She|He) read\b", r"\1 red"),
    (r"\bI read that in\b", "I red that in"),
    (r"\bYou read it in a day\b", "You red it in a day"),
    (r"\bShe read the whole\b", "She red the whole"),
    (r"\b(island|island mainly|lady) lives\b", r"\1 livs"),
    (r"\b(I read a mystery|An attorney read)\b", lambda m: m[0].replace("read", "red")),
    (r"\blikely close\b", "likely cloze"),
    (r"24/7", "twenty-four seven"),
    (r"\bmovie/game\b", "movie, or a game"),
    (r"\bsomething/somebody\b", "something, or somebody"),
    (r" vs\.? ", " versus "),
    (r"\bis A ", "is eigh "),
    (r"^A trumps B$", "eigh trumps bee"),
    (r"\bsh\*t\b", "shit"),
    (r"(?i)\bchees(y|ier|iest)\b", r"cheez\1"),
    (r"\bof A and", "of eigh and"),
    (r"(?i)(?<!so )\bclose (?=down|the |your |her |his |my |it|this |that |our )", "cloze "),
    (r"\bAm I close\?", "Am I cloce?"),
    (r"(?i)\bexcuse me\b", "excuze me"),
    (r"\bexcuse the\b", "excuze the"),
    (r"(?i)\blive and learn\b", "liv and learn"),
    (r"\band live on\b", "and liv on"),
    (r"(?i)\blive(s?) and breathe", r"liv\1 and breathe"),
    (r"^close up$", "cloze up"),
    (r"^tear (?=down$|apart$|off$|away$|into$|up$)", "tare "),
    (r"(?i)\btear(s?) (?=around\b|through\b)", r"tare\1 "),
    (r"(?i)\b(r)agged on\b", r"\1agd on"),
    (r"(?i)\b(v)egged\b", r"\1edged"),
    (r"(?i)\b(p)syche(s?) (?=(?:\w+ )?out\b)", r"\1sych\2 "),
    (r"\bmirror tears me\b", "mirror tares me"),
    (r"(?i)\buse (?=this|the |a |your |my |up|it up|them |water)", "yooze "),
    (r"(?i)\buses\b", "yoozes"),
    (r"\bday wind down\b", "day wined down"),
    (r"20/20", "twenty twenty"),
    (r"\bRSVPed\b", "R S V peed"),
    (r"\bRSVPs\b", "R S V peas"),
    (r"\bTGIF\b", "T G I F"),
    (r"\bbow (?=to\b|your|out\b|when)", "bough "),
    (r"^bow$", "bough"),
    (r"\b(will|[Pp]lease|[Cc]lasses) resume\b", r"\1 rezoom"),
    (r"\bservice resumes\b", "service rezooms"),
    (r"\b(your|my|his|her) resume\b", r"\1 résumé"),
    (r"\bin 1970\b", "in nineteen seventy"),
    (r"\bused to\b", "yoost to"),
    (r"(didn't|did \w+|Did \w+) use to\b", r"\1 yoost to"),
    (r"\bsupposed to\b", "suppoast to"),
    (r"\bclose (?=to\b|collaboration)", "cloce "),
    (r"\b([Rr])ecord (the|every)\b", r"\1ecoard \2"),
    (r"\bresume(s?)\b", r"résumé\1"),
    (r"\bread (?=his theory|his texts|it, but|the book and passed|it three times|the letter twice|chapter one)", "red "),
    (r"\bhave to read between\b", "have to reed between"),
    (r"\blives in the moment", "livs in the moment"),
    (r"(?i)\blive(s?) it up\b", r"liv\1 it up"),
    (r"\bthe dog lives\b", "the dog livs"),
    (r"\bdove into\b", "doave into"),
    (r"\bdove (in to|right into)\b", r"doave \1"),
    (r"\bNobody read my report\b", "Nobody red my report"),
    (r"\b(descent|million people) live here\b", r"\1 liv here"),
    (r"\bthe bakery close\b", "the bakery cloze"),
    (r"\bconfusion, use full\b", "confusion, yooze full"),
    (r"\bLet me use an analogy\b", "Let me yooze an analogy"),
    (r"\bPolice use radar\b", "Police yooze radar"),
    (r"\barticle presents\b", "article prezents"),
    (r"\btribe lives\b", "tribe livs"),
    (r"\bstunning upset\b", "stunning upp-set"),
    (r"^upgrade$", "upgraide"),
    (r"\bjudge read the verdict\b", "judge red the verdict"),
    (r"\bI read the lease\b", "I red the lease"),
    (r"\bread my palm\b", "red my palm"),
    (r"\bWatchmakers use\b", "Watchmakers yooze"),
    (r"\bpeople live with\b", "people liv with"),
    (r"\bisland live by\b", "island liv by"),
    (r"\bfans live\b", "fans liv"),
    (r"\bbears live\b", "bears liv"),
    (r"\bpolls close\b", "polls cloze"),
    (r"\bSanta lives\b", "Santa livs"),
    (r"\bmachine extracts\b", "machine exstracts"),
    (r"\bWe read by\b", "We red by"),
    (r"\bTear a sheet\b", "Tair a sheet"),
    (r"\blive up to\b", "liv up to"),
    (r"\bteared up\b", "teered up"),
    (r"\btearing up(?=[?!])", "teering up"),
    (r"\bwhom live\b", "whom liv"),
    # aged đọc hai âm khi nghĩa là có tuổi
    (r"\b(her|His|Their) aged\b", r"\1 aijid"),
    (r"\b([Tt]he) aged(?=\.| king)", r"\1 aijid"),
    (r"\bLive within\b", "Liv within"),
    (r"\bcouple lives next\b", "couple livs next"),
    (r"\bWe read a case\b", "We red a case"),
    (r"\bI read about it in the newsletter", "I red about it in the newsletter"),
    (r"\bStores use data\b", "Stores yooze data"),
    (r"\bGrandma winds\b", "Grandma wines"),
    (r"\bHe winds the\b", "He wines the"),
    (r"\bvine winds\b", "vine wines"),
    (r"\bWind the rope\b", "Wined the rope"),
    (r"\b(She|He) wound (?=the|up)", r"\1 wownd "),
    (r"\bWhich console\b", "Which cahnsole"),
    (r"\bthousand people live here\b", "thousand people liv here"),
    (r"\bcolony lives under\b", "colony livs under"),
    (r"\bI read comics under\b", "I red comics under"),
    (r"\bWe read about the Boston\b", "We red about the Boston"),
    (r"\bPros use\b", "Pros yooze"),
    (r"\bcourt read the\b", "court red the"),
    (r"\byou use power\b", "you yooze power"),
    (r"\bhard but lives\b", "hard but livs"),
    (r"\blandlord lives\b", "landlord livs"),
    (r"\bFirst, separate the\b", "First, sepperate the"),
    (r"\bI read six books in total\b", "I red six books in total"),
    (r"\binsult (?=you\b|your\b|my\b|him\b|her\b)", "in-sult "),
    (r"\bI read the novel in translation\b", "I red the novel in translation"),
    (r"(?i)\btear(s?) up (?=at\b|when|every)", r"teer\1 up "),
    (r"\blives (?=in\b|here\b|upstairs\b|near\b|alone\b|downtown\b|longer\b)", "livs "),
    (r"\b(friends|parents|generations|seniors|freshmen|rather|races) live\b", r"\1 liv"),
    (r"\bread the plot summary, not\b", "red the plot summary, not"),
    (r"(?i)\blive(s?) (on|off)\b(?! (?:TV|air|stage))", r"liv\1 \2"),
    (r"(?i)\babuse (?=the |your |my |a |animals|painkillers)", "abuze "),
    (r"^number \+ ", ""),
    (r"\b(strongly|no one) object(s?)\b", r"\1 objekt\2"),
    (r"\bsexual content\b", "sexual kahntent"),
    (r"(?i)\b(fresh|local|own) produce\b", r"\1 pro-duce"),
    (r"\bproduce section\b", "pro-duce section"),
    (r"\bread from her\b", "red from her"),
    (r"\b(I read a profile|actors read the script|She read a passage)\b", lambda m: m.group(1).replace("read", "red")),
    (r"\b(She|He|newscaster) read (?=one\b|the\b)", r"\1 red "),
    (r"\b(never|that I) read it\b", r"\1 red it"),
    (r"\b(banks|park|would|will) close (?=early|at\b|soon)", r"\1 cloze "),
]

# Chữ mà bộ đọc tự phiên âm sai so với từ điển CMU: sửa thẳng trên phiên âm, bỏ qua dấu trọng âm khi so.
PHONEMES = [
    ("bɑːɹɹɪstɚ", "bɚɹˈiːstə"),
    ("bɑːɹɹɪstə", "bɚɹˈiːstə"),
    ("ɛseɪtʃeɪtʃeɪtʃ", "ʃː"),
    ("ɛseɪtʃeɪtʃ", "ʃː"),
    ("ɹæpʌnzəl", "ɹəpˈʌnzəl"),
    ("pɹətɛstɚz", "pɹˈoʊtɛstɚz"),
    ("pɑːɹtɪsɪpəl", "pˈɑːɹtɪsˌɪpəl"),
    ("ɹᵻhæb", "ɹˈiːhæb"),
    ("mɑːɹkiːɾɚ", "mˌɑːɹkɪɾɚ"),
    ("ʌndɚwɛɹ", "ˈʌndɚwˌɛɹ"),
    ("ʌndɚteɪkɚ", "ˈʌndɚtˌeɪkɚ"),
    ("ɪntɚɹʌpt", "ˌɪntɚɹˈʌpt"),
    ("ɪntəfɪɹ", "ˌɪntɚfˈɪɹ"),
    ("kʌbəd", "kˈʌbɚd"),
    ("pɪkæsoʊ", "pɪkˈɑːsoʊ"),
    ("sælsə", "sˈɑːlsə"),
    ("kæfeɪ", "kæfˈeɪ"),
    ("bʌfeɪ", "bəfˈeɪ"),
    ("bʌfɪts", "bəfˈeɪz"),
    ("bʌfɪt", "bəfˈeɪ"),
    ("tuːpeɪ", "tuːpˈeɪ"),
    ("θæŋksɡɪvɪŋ", "θˌæŋksɡˈɪvɪŋ"),
    ("mʌltɪplaɪ", "mˈʌltɪplˌaɪ"),
    ("sɪɾi pɜːmɪts", "sˈɪɾi pɚmˈɪts"),
    ("wɪl diːkɹiːs", "wɪl dɪkɹˈiːs"),
    ("ɐn ædvəkeɪt", "ɐn ˈædvəkət"),
    ("ædvəkʌt", "ˈædvəkət"),
    ("stɹɔŋ ædvəkeɪt", "stɹˈɔŋ ˈædvəkət"),
    ("ɐ duːplᵻkeɪt", "ɐ dˈuːplɪkət"),
    ("ɐmɛɹɪkɑːnə", "ɐmˌɛɹɪkˈænə"),
    ("nɔːsɪəs", "nˈɔːʃəs"),
    ("θɪŋɡɐmædʒɪɡ", "θˈɪŋəmədʒˌɪɡ"),
    ("baʊdʒi", "bˈuːʒi"),
    ("kæfkiːsk", "kˌɑːfkəˈɛsk"),
    ("huːbɹɪs", "hjˈuːbɹɪs"),
]
PHONEMES = [("[ˈˌ]?".join(["", *sound]), fixed) for sound, fixed in PHONEMES]


def spoken(text: str) -> str:
    for pattern, sound in SPOKEN:
        text = re.sub(pattern, sound, text)
    return text


def fix(phonemes: str) -> str:
    for pattern, sound in PHONEMES:
        phonemes = re.sub(pattern, sound, phonemes)
    return phonemes


def read_pack(path: Path) -> dict[str, bytes]:
    if not path.exists():
        return {}
    raw = path.read_bytes()
    size = struct.unpack("<I", raw[:4])[0]
    index = json.loads(raw[4 : 4 + size])
    body = raw[4 + size :]
    return {text: body[at : at + length] for text, (at, length) in index.items()}


def write_pack(path: Path, clips: dict[str, bytes]) -> None:
    index, at = {}, 0
    for text, clip in clips.items():
        index[text] = [at, len(clip)]
        at += len(clip)
    head = json.dumps(index, ensure_ascii=False, separators=(",", ":")).encode()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(struct.pack("<I", len(head)) + head + b"".join(clips.values()))


kokoro: Kokoro


def load(models: str) -> None:
    """Mỗi tiến trình giữ một mô hình chạy một luồng: nhanh hơn hẳn một mô hình chạy nhiều luồng."""
    global kokoro
    options = ort.SessionOptions()
    options.intra_op_num_threads = 1
    session = ort.InferenceSession(f"{models}/kokoro-v1.0.int8.onnx", options)
    kokoro = Kokoro.from_session(session, f"{models}/voices-v1.0.bin")
    phonemize = kokoro.tokenizer.phonemize
    kokoro.tokenizer.phonemize = lambda *args, **options: fix(phonemize(*args, **options))


def say(text: str, voice: str) -> bytes:
    audio, rate = kokoro.create(spoken(text), voice=VOICES[voice], speed=0.95, lang="en-us")
    # Khoảng lặng ngắn hai đầu để trình duyệt không cắt mất âm đầu và âm cuối.
    pad = np.zeros(int(rate * 0.12), dtype=np.float32)
    audio = np.concatenate([pad, audio * (0.89 / max(np.abs(audio).max(), 1e-6)), pad])
    out = io.BytesIO()
    sf.write(out, audio, rate, format="MP3")
    return out.getvalue()


def make(job: dict) -> str:
    path = OUT / job["path"]
    old = {t: clip for t, clip in read_pack(path).items() if not (RESPELL and spoken(t) != t)}
    if list(old) == job["texts"]:
        return ""
    write_pack(path, {t: old.get(t) or say(t, job["voice"]) for t in job["texts"]})
    return f"{path} {len(job['texts'])} câu, {path.stat().st_size // 1024} KB"


def main() -> None:
    jobs = json.load(sys.stdin)
    with Pool(initializer=load, initargs=(sys.argv[1],)) as pool:
        for line in pool.imap_unordered(make, jobs):
            if line:
                print(line, flush=True)

    # Danh sách có thể chỉ gồm vài bài, nên chỉ xoá gói thừa khi được yêu cầu rõ
    if "--prune" not in sys.argv:
        return
    wanted = {OUT / job["path"] for job in jobs}
    for path in OUT.glob("*/*.bin"):
        if path not in wanted:
            path.unlink()
            print("xoá", path)


if __name__ == "__main__":
    main()
