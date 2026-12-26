/**
 * Gắn chủ điểm ngữ pháp cho một câu tiếng Anh bằng quy tắc mẫu câu (không dùng AI).
 * Quy tắc xếp từ cấu trúc đặc trưng nhất tới chung nhất, nên id đầu tiên là chủ điểm chính.
 * Chỗ nào gắn sai thì ghi `topics` ngay trong bài nguồn để thay kết quả này.
 */

// gốc:quá khứ:phân từ hai
const IRREGULAR = `arise:arose:arisen awake:awoke:awoken be:was:been bear:bore:born beat:beat:beaten become:became:become
begin:began:begun bend:bent:bent bet:bet:bet bite:bit:bitten bleed:bled:bled blow:blew:blown break:broke:broken
bring:brought:brought build:built:built burn:burnt:burnt burst:burst:burst buy:bought:bought catch:caught:caught
choose:chose:chosen come:came:come cost:cost:cost creep:crept:crept cut:cut:cut deal:dealt:dealt dig:dug:dug
do:did:done draw:drew:drawn dream:dreamt:dreamt drink:drank:drunk drive:drove:driven eat:ate:eaten fall:fell:fallen
feed:fed:fed feel:felt:felt fight:fought:fought find:found:found fit:fit:fit flee:fled:fled fly:flew:flown
forbid:forbade:forbidden forget:forgot:forgotten forgive:forgave:forgiven freeze:froze:frozen get:got:gotten
give:gave:given go:went:gone grow:grew:grown hang:hung:hung have:had:had hear:heard:heard hide:hid:hidden hit:hit:hit
hold:held:held hurt:hurt:hurt keep:kept:kept know:knew:known lay:laid:laid lead:led:led leave:left:left lend:lent:lent
let:let:let lie:lay:lain light:lit:lit lose:lost:lost make:made:made mean:meant:meant meet:met:met pay:paid:paid
put:put:put quit:quit:quit read:read:read ride:rode:ridden ring:rang:rung rise:rose:risen run:ran:run say:said:said
see:saw:seen seek:sought:sought sell:sold:sold send:sent:sent set:set:set shake:shook:shaken shine:shone:shone
shoot:shot:shot show:showed:shown shut:shut:shut sing:sang:sung sink:sank:sunk sit:sat:sat sleep:slept:slept
slide:slid:slid speak:spoke:spoken spend:spent:spent spill:spilt:spilt split:split:split spread:spread:spread
stand:stood:stood steal:stole:stolen stick:stuck:stuck sting:stung:stung strike:struck:struck swear:swore:sworn
sweep:swept:swept swim:swam:swum swing:swung:swung take:took:taken teach:taught:taught tear:tore:torn tell:told:told
think:thought:thought throw:threw:thrown understand:understood:understood wake:woke:woken wear:wore:worn
win:won:won wind:wound:wound write:wrote:written`
  .split(/\s+/)
  .map((v) => v.split(':') as [string, string, string])

const pick = (i: 0 | 1 | 2) => [...new Set(IRREGULAR.map((v) => v[i]))]
// Động từ quy tắc đuôi -ed; loại các từ tận cùng -ed mà không phải động từ.
const ED = String.raw`(?!(?:red|bed|need|feed|seed|speed|shed|wed|hundred|indeed|naked|wicked|sacred|ahead|bleed)\b)[a-z]{2,}ed`
const PP = `(?:${[...pick(2), 'got', 'burned', 'dreamed', 'learnt'].join('|')}|${ED})`
const PAST = `(?:${[...pick(1).filter((v) => !['put', 'cut', 'let', 'set', 'hit', 'cost', 'read', 'shut', 'fit', 'bet', 'hurt', 'quit', 'spread', 'split', 'burst', 'beat', 'become', 'come', 'run'].includes(v)), 'were', 'came', 'ran', 'became'].join('|')}|${ED})`

const PRON = '(?:i|you|he|she|it|we|they)'
const OBJ = '(?:me|you|him|her|it|us|them|someone|somebody|everyone|people)'
/** Trạng từ hay chen giữa trợ động từ và động từ. */
const ADV = String.raw`(?:(?:\w+ly|not|never|ever|already|just|yet|still|always|also|really|probably|definitely|finally|recently|only|all|both|actually|totally) )*`
const AUX = '(?:do|does|did|am|is|are|was|were|have|has|had|can|could|will|would|shall|should|may|might|must)'
const ED_ADJ = '(?:bor|interest|excit|tir|surpris|amaz|annoy|confus|worri|embarrass|disappoint|relax|shock|frighten|terrifi|exhaust|satisfi|depress|frustrat|thrill|inspir|fascinat|disgust|charm|pleas|amus|alarm|astonish)'

type Rule = [id: number, test: RegExp | ((s: string) => boolean)]

const re = (source: string) => new RegExp(source)
const IF_PAST = re(String.raw`\bif (?:\w+'?\w* ){1,3}?${ADV}(?:${PAST}|did not|did|could)\b`)
const IF_HAD = re(String.raw`\b(?:if (?:\w+'?\w* ){1,3}?had ${ADV}${PP}|if (?:${PRON})'d ${ADV}${PP})\b`)
const WOULD_HAVE = re(String.raw`(?:\bwould|\bcould|\bmight|'d) ${ADV}have ${ADV}${PP}\b`)
const WOULD = re(String.raw`(?:\bwould|\bcould|\bmight|${PRON}'d)\b(?! ${ADV}have ${ADV}${PP}\b)`)

const RULES: Rule[] = [
  // Đảo ngữ, câu chẻ, cấu trúc trang trọng
  [86, re(String.raw`^(?:never|rarely|seldom|hardly|scarcely|barely|no sooner|not only|not until[^,]*?|little|nowhere|not once|under no circumstances|at no time|on no account|in no way) (?:before )?${AUX}\b`)],
  [87, re(String.raw`^(?:only (?:after|when|then|by|if|in|later|once|with)\b.*?\b${AUX} ${PRON}\b|so \w+ (?:was|were|is|are|did)\b|such (?:was|is|were) )`)],
  [82, (s) => !s.endsWith('?') && re(String.raw`^(?:had (?:${PRON}|the \w+) ${ADV}${PP}|were (?:${PRON}|the \w+) |should (?:${PRON}|the \w+|anyone) ).*,`).test(s)],
  [88, re(String.raw`^(?:(?:in|on|under|among|at|beside|behind|next to|near|off|down|up|out|away|here|there)\b[^,]{0,30}?\b(?:stood|sat|lay|hung|came|comes|goes|ran|flew|was|were) (?:a|an|the|my|his|her|some|two|three|four)\b|even more \w+ (?:was|is)\b)`)],
  [83, re(String.raw`\b(?:suggest|recommend|insist|demand|ask|propose|request|require|advise|urge)(?:s|ed|d|ing)? that (?:(?:he|she|it) (?:not )?(?:be|\w+(?<!s)(?<!ed))\b|(?:[\w']+ ){1,3}?(?:not )?be\b|(?:no one|students|people) (?:not )?\w+)`)],
  [84, re(String.raw`\bit(?: is|'s| was) (?:very )?(?:important|essential|vital|necessary|crucial|imperative|advisable|desirable) that\b`)],
  [85, re(String.raw`\b(?:it(?: is|'s) (?:high |about )?time (?:${PRON}|the \w+) ${PAST}|(?:would|'d) rather (?:${PRON}|the \w+) (?:not )?(?:${PAST}|did not))\b`)],
  [92, re(String.raw`(?:\bwill|'ll|by .* will) ${ADV}have been \w+ing\b`)],
  [91, re(String.raw`\b(?:seem|seems|seemed|appear|appears|appeared|claim|claims|claimed|happen|happened|said|believed|thought|reported|expected|pretend|pretended|hope|hoped|would like|would love|lucky|sorry|glad) to have ${PP}\b`)],
  [93, re(String.raw`^(?:not )?having (?:been )?${PP}\b.*,|^(?:when|while|if|although|though|once|until|unless) (?:\w+ing|${PP}|tired)\b[^,]*,|^(?:since|after|before|on) \w+ing\b[^,]*,|, \w+ing (?:her|his|my|their|a|an|the) \w+[.]?$|^(?:built|seen|written|made|located|born|surrounded|given|compared|raised|painted|left) [^,]*,|^\w+ing [^,]{0,40}, (?:he|she|it|they|i|we) `)],
  [90, re(String.raw`^(?:weather permitting|all things considered|\w+ (?:permitting|finished|done|over))\b.*,|, (?:his|her|their|its|my) \w+ (?:\w+ing|${PP}|closed|open)\b|\bwith (?:the |her |his |my )?\w+ (?:on|off|closed|open)[.]$|^with \w+(?: \w+)? \w+ing\b.*,`)],
  [81, (s) => (IF_HAD.test(s) && WOULD.test(s) && !WOULD_HAVE.test(s)) || (IF_PAST.test(s) && !IF_HAD.test(s) && WOULD_HAVE.test(s))],
  [72, (s) => (WOULD_HAVE.test(s) && !IF_PAST.test(s)) || (IF_HAD.test(s) && WOULD_HAVE.test(s)) || re(String.raw`\bi wish (?:\w+ ){1,2}had ${ADV}${PP}\b`).test(s)],
  // Câu điều kiện loại 2, câu ước hiện tại
  [66, (s) => (IF_PAST.test(s) && WOULD.test(s) && !IF_HAD.test(s)) || re(String.raw`\b(?:i wish|if only) (?:\w+ ){1,2}(?:${PAST}|could)\b(?! ${ADV}${PP})|\bif i were you\b`).test(s)],
  [77, re(String.raw`\bhad ${ADV}been \w+ing\b`)],
  [57, re(String.raw`(?:\bhave|\bhas|'ve|'s) ${ADV}been \w+ing\b`)],
  [76, (s) => re(String.raw`(?:\bwill|'ll) ${ADV}(?:be \w+ing|have ${ADV}${PP})\b`).test(s) && !/have been \w+ing/.test(s)],
  [75, re(String.raw`\b(?:must|might|may|could|should|can not|could not|should not|need not|must not) ${ADV}have ${ADV}${PP}\b`)],
  [63, re(String.raw`\b(?:have|has|had|having|get|gets|got|getting) (?:my|your|his|her|our|their) (?:\w+ ){1,2}?(?:cut|done|made|fixed|repaired|checked|painted|cleaned|washed|serviced|delivered|taken|tested|replaced|installed|removed|styled|pressed|altered|printed)\b`)],
  [74, re(String.raw`\bit(?: is|'s| was) (?:widely )?(?:said|believed|thought|reported|expected|claimed|estimated) that\b|\b(?:is|are|was|were) (?:widely )?(?:said|believed|thought|reported|expected|known|considered) to\b|\bbeing ${PP} by\b|\b(?:like|hate|avoid|enjoy|mind|without)s? being ${PP}\b`)],
  [62, re(String.raw`(?:\bwill|\bcan|\bmust|\bshould|\bmay|\bmight|\bcould|\bwould|'ll|\bto) ${ADV}be ${ADV}(?!(?:${ED_ADJ})ed\b)${PP}\b|\b(?:has|have|had) ${ADV}been ${ADV}(?!(?:${ED_ADJ})ed\b)${PP}\b|\b(?:am|is|are|was|were|'s|'re) being ${PP}\b`)],
  [78, /\bas (?:if|though)\b/],
  [79, re(String.raw`\bno matter (?:how|what|who|where|when|which)\b|^however (?:much|hard|\w+ (?:${PRON}|the)\b)|\b\w+ as (?:he|she|it|they) (?:is|was|may be|might be)\b.*,|^whatever\b.*,`)],
  [53, re(String.raw`^the (?:more|less|\w+er)\b[^,]*, the (?:more|less|better|worse|\w+er)\b|\b(?:twice|half|(?:two|three|four|five|ten) times) (?:as \w+|the \w+|more)\b.*\b(?:as|than|of)\b|\b(\w+er) and \1\b|\bmore and more\b|\bless and less\b`)],
  [89, re(String.raw`^it(?: is| was|'s) (?!(?:very |so )?(?:important|essential|necessary|clear|true|obvious|possible|likely|said|believed|a pity|a shame|the first time)\b)(?:not )?(?:\w+'?\w* ){1,4}?(?:who|that) |^(?:what|all) (?:${PRON}|the \w+) (?:\w+ )?(?:need|needs|want|wants|like|likes|love|loves|hate|hates|did|do|does)s?\b.*\b(?:is|was)\b|^the (?:reason|thing|person|place|one) .+ (?:is|was) (?:that|to|because|the|my|her|his)\b`)],
  [73, re(String.raw`^(?:that|whether) (?:${PRON}|the \w+|we|[a-z]+) \w+.*\b(?:is|was|surprised|depends|matters|does not|doesn't)\b|\bthe (?:truth|problem|fact|point|question|trouble|idea) (?:is|was) (?:that|whether|why|how)\b|\bdepends on (?:whether|how|what)\b`)],
  [67, re(String.raw`^the \w+ (?:\w+ing|${PP}) (?:to|in|at|on|by|with|near)\b(?: \w+){1,3} (?:is|are|was|were|tastes?|looks?)\b|, (?:who|which|whose|whom)\b|, where (?:${PRON}|the \w+)\b|\b(?:all|some|most|many|both|none|one) of (?:whom|which)\b|\b(?:the|a|an) (?:man|woman|girl|boy|people|person|house|book|car|letter|picture) (?:\w+ing|${PP}) (?:in|on|at|by|next|near|over|there)\b`)],
  [80, re(String.raw`\b(?:denied|admitted|apologi[sz]ed for|insisted on|blamed|accused|congratulated|threatened|urged|boasted|objected) (?:\w+ )?(?:of |for |on |about |to )?\w+(?:ing|\b)|\b(?:promised|refused|offered|agreed) to \w+|\b(?:advised|reminded|warned|encouraged|invited) (?:me|him|her|us|them|my \w+|the \w+) (?:not )?to \w+|\bthanked \w+ for \w+ing\b`)],
  [65, re(String.raw`\b(?:do you know|can you tell me|could you tell me|i wonder|i'd like to know|do you remember|could you explain|have you any idea|can you remember)\b.*\b(?:what|where|when|why|how|if|whether|who|which)\b|, (?:shall we|will(?: not)? you|would you)\?$`)],
  [68, re(String.raw`\b(?:said|told ${OBJ}|told (?:my|the) \w+|explained|replied|promised) (?:that )?(?:${PRON}|the \w+|my \w+) (?:${PAST}|had|was|were|would|could|might)\b|\b(?:asked|wanted to know)(?: ${OBJ})? (?:if|whether|where|what|when|why|how)\b|\b(?:told|asked) ${OBJ} (?:not )?to \w+`)],
  [64, /\b(?:interested in|good at|bad at|afraid of|proud of|depends? on|depended on|worried about|listen(?:s|ed|ing)? to|wait(?:s|ed|ing)? for|look(?:s|ed|ing)? forward to|belongs? to|famous for|responsible for|keen on|fond of|similar to|different from|made of|succeed(?:s|ed)? in|consists? of|tired of|full of|aware of|capable of|pay(?:s|ing)? for|paid for|agree(?:s|d)? with|rel(?:y|ies|ied) on|apply for|applied for|crazy about|excited about|married to|jealous of|angry with|proud of|scared of|used for)\b/],
  [55, re(String.raw`\b(?:was|were) ${ADV}\w+ing\b.*\b(?:when|while)\b.*\b${PAST}\b|^(?:when|while) .*\b(?:was|were) ${ADV}\w+ing\b.*,|\b${PAST}\b.*\bwhile (?:${PRON}|the \w+|my \w+) (?:was|were) \w+ing\b`)],
  [58, re(String.raw`\b(?:am|is|are|was|were|be|been|get|gets|got|getting|'m|'re|'s) ${ADV}used to\b`)],
  [34, re(String.raw`\b(?:used to (?!\w+ing\b)\w+|did ${PRON} use to)\b`)],
  [56, (s) => re(String.raw`\bhad ${ADV}(?!(?:a|an|the|to)\b)${PP}\b`).test(s) && !IF_HAD.test(s)],
  [69, re(String.raw`^it (?:takes|took|will take) (?:\w+ )?(?:\w+ )?(?:\w+ )?(?:to \w+|minutes|hours|days|weeks|months|years)\b|^it(?: is|'s| was| will be) (?:\w+ )?(?:\w+ )(?:to \w+|for \w+ to|of \w+ to)\b|^there (?:must|might|may|should|will|seems?|used to|is likely to) (?:to )?be\b|^it (?:turned out|seems|appears|looks like|does not matter)\b`)],
  [54, re(String.raw`\b(?:must|might|may|could|can not) be (?:\w+ing\b|(?:very |really |so |pretty )?(?:tired|hungry|right|wrong|joking|true|nice|hard|busy|sick|rich|angry|upset|happy|fun|difficult|exciting|lost)\b|(?:at|in) (?:the|his|her|work|home)\b)|\b(?:must|might|can not|could) be (?:the|a|an|my|your)\b|\b(?:must|might) (?:know|have (?:a|an|some|lots?))\b`)],
  [51, /\b(?:unless|as long as|so long as|provided that|providing that|in case)\b/],
  [59, /^(?:(?:each|neither|either|none|half|all|most|one|a number|the number) of\b|not only\b.*\bbut\b)|, (?:along|together) with\b.*, (?:is|was|has)\b/],
  [49, /\b(?:new|old|red|blue|big|small|other|right|same|next|last|cheap|expensive) ones?\b|\b(?:think|hope|afraid|guess|suppose|expect) (?:so|not)\b|\b(?:those|that) (?:of|in)\b(?=.* than\b)|\bas (?:my|your|his|her) \w+ (?:does|did)\b|\b(?:friend|fan) of (?:mine|yours|his|hers|ours|theirs)\b/],
  [48, /\bthe (?:rich|poor|elderly|young|unemployed|homeless|blind|deaf|nile|alps|amazon|himalayas|united states|united kingdom|netherlands|philippines)\b(?! \w+ (?:man|woman|child|people))/],
  // Cấp A2 và mẫu câu chức năng
  [40, re(String.raw`, (?:is|are|was|were|do|does|did|can|will|would|could|should|have|has)(?: not)? (?:${PRON}|there)\?$`)],
  [44, re(String.raw`^(?:so|neither|nor) ${AUX} (?:i|we|he|she|they|my \w+)\b|\b(?:me too|me neither)\b|\bnot\b.*, either[.!]?$|\band (?:so|neither|nor) ${AUX} \w+|\b(?:so|neither) (?:do|am|have|did|can|will) i\b|\b(?:i|we|he|she|they) (?:do|am|did|have|can|will|does|is|are), too\b`)],
  [47, re(String.raw`^what (?:a|an) .*!$|^how (?!(?:much|many|long|far|old|often|about|are|do|is)\b)\w+(?: ${PRON}\b.*)?!$|^what \w+(?: \w+)?!$|^such (?:a|an) .*!$`)],
  [52, /(?:^|[.;!?] )(?:however|besides|moreover|furthermore|therefore|meanwhile|nevertheless|in addition|on the other hand|as a result|otherwise|instead),|\b(?:extremely|absolutely|fairly|incredibly|slightly|totally|completely|entirely) \w+/],
  [50, /\b(?:because of|due to|despite|in spite of|although|even though|even if|whereas|thanks to|as a result of)\b|^(?:since|as) [^,]+,|, (?:so|while|whereas) (?:i|you|he|she|it|we|they|my|the)\b|, though\b/],
  [45, /\b(?:in order (?:not )?to|so as (?:not )?to|so that)\b|\bfor (?:cutting|opening|cleaning|making|measuring|storing|carrying|cooking|keeping)\b/],
  [41, (s) => /\bif\b|^when .*, .*\b(?:will|'ll)\b/.test(s) && !IF_PAST.test(s) && !IF_HAD.test(s) && !/\b(?:ask(?:ed|s)?|know|wonder|see|not sure|as if|check)\b[^,]* if\b/.test(s)],
  [60, /\b(?:remember|forget|stop|try|regret)(?:s|ped|red|ted|ed|ping|ting)? (?:to \w+|\w+ing)\b|\b(?:forgot|forgot to|tried to|stopped) \w+ing\b|\b(?:go|went) on (?:to \w+|\w+ing)\b/],
  [61, re(String.raw`\b(?:want|wants|wanted|tell|tells|expect|expects|expected|would like|'d like|allow|allows|allowed|advised|encourage[sd]?|persuaded?|reminded?|warned?|ordered|taught|forced?|enabled?|invited?) (?:${OBJ}|my \w+|the \w+) (?:not )?to \w+|\b(?:make|makes|made|let|lets|making|letting) (?:me|him|her|us|them|my \w+|the \w+) (?!(?:a|an|the|some|to)\b)\w+|\b(?:hear|heard|see|saw|watch|watched|notice|noticed|keep|keeps|kept) (?:${OBJ}|the \w+|my \w+) \w+ing\b`)],
  [70, re(String.raw`\b(?:find|finds|found) it (?:\w+ )?\w+ (?:to|that)\b|\b(?:would|'d) rather\b|\bprefers? \w+ing to\b|\bwhat (?:${PRON}) (?:need|want)s? (?:is|to)\b`)],
  [43, /\btoo \w+ (?:to|for)\b|\b\w+ enough (?:to|for)\b|\benough \w+ (?:to|for)\b|\bso \w+(?: \w+)? that\b|\bsuch (?:a |an )?\w+ \w+|\btoo (?:much|many)\b|\bnot \w+ enough\b/],
  [42, re(String.raw`\b(?:the|a|an|some|any|someone|somebody|people|anyone|those|one|everything|something|all) (?:[a-z']+ ){0,2}?(?:who|which|whose|that) (?:${AUX}\b|${PAST}\b|\w+s\b|${PRON}\b)|\b(?:place|house|city|town|shop|restaurant|room|day|time|reason) (?:where|when|why) (?:${PRON}|the|my|we)\b`)],
  [28, re(String.raw`\b(?:am|is|are|was|were|be|feel|feels|felt|look|looks|looked|seem|seems|get|got|'m|'re|'s) (?:(?:very|really|so|a bit|quite|too|not) )*${ED_ADJ}(?:ed|ing)\b`)],
  [53, /\bmore and more\b/],
  [20, /\bthe (?:\w+est|most \w+|least \w+|best|worst)\b(?! of luck)|\bmy (?:best|favorite) \w+ ever\b/],
  [29, /\b(?:not )?(?:as|so) \w+ as\b|\bthe same (?:\w+ )?as\b|\b(?:more|less) \w+ly than\b|\b(?:faster|harder|earlier|later|better|longer) than (?:i|you|he|she|we|they)\b/],
  [19, /\b(?!(?:other|rather|after|over|under|never|ever)\b)(?:\w+er|more \w+|less \w+|better|worse) than\b|\b(?:much|a lot|a bit|even|far|slightly) (?:\w+er|better|worse|more \w+)\b/],
  [38, re(String.raw`\b(?:am|is|are|was|were|'s|'re) ${ADV}(?!(?:${ED_ADJ})ed\b|(?:married|used|supposed|gone|done with|got|been|fed|allowed to be)\b)${PP}\b(?! to\b)|\b(?:is|are|was|were) ${PP} (?:by|in|at|from|every)\b`)],
  [35, re(String.raw`(?:\bhave|\bhas|'ve) ${ADV}(?!(?:a|an|the|to|got|had to)\b)${PP}\b|'s ${ADV}(?:been|gone|got|done|had) (?:to|a|an|the)\b`)],
  [33, re(String.raw`\b(?:was|were) ${ADV}(?!(?:going|interesting|amazing|boring|exciting|nothing|something|anything|everything|morning|evening|king|thing|ring|spring|string|during)\b)\w+ing\b`)],
  [18, /\b(?:would|'d) (?:like|love|prefer)\b/],
  [37, /\b(?:want|decide|hope|plan|need|learn|agree|offer|promise|refuse|seem|manage|choose|expect|forget|try|start|begin|like|love|hate)(?:s|ed|d|ned)? to \w+|\b(?:wanted|decided|hoped|planned|needed|learned|agreed|offered|promised|refused|seemed|managed|chose|tried) to \w+|\b(?:enjoy|finish|mind|keep|avoid|suggest|practi[cs]e|imagine|miss|like|love|hate|start|stop|give up|feel like)(?:s|ed|d|ped)? (?!(?:morning|evening|thing|something|anything|nothing|king|ring|spring|string)\b)\w+ing\b|\b(?:good|thank you|thanks|interested) (?:at|for|in) \w+ing\b/],
  [32, re(String.raw`\b(?:going to (?!(?:the|a|an|my|his|her|work|school|bed|church)\b)\w+|gonna \w+|will)\b|'ll\b`)],
  [30, /\b(?:should|must|have to|has to|had to|need not|ought to|had better|'d better|may|might)\b|\bhave got to\b|\bgotta\b|\bsupposed to\b/],
  [17, /\b(?:can|cannot|could)\b|\bable to\b/],
  [26, /\beither\b.*\bor\b|\bneither\b.*\bnor\b|\bboth\b .*\band\b|\b\w+ (?:because|until|as soon as|whenever) \w+|\b(?:after|before|when|while|since) (?:i|you|he|she|it|we|they)\b/],
  [58, /\bwould (?:always|often) \w+/],
  [22, /\b(?:a|an|one|two|three|some) (?:piece|cup|bottle|glass|slice|loaf|bowl|bar|kilo|carton|can|jar|tube)s? of\b/],
  [39, /\bby (?:bus|car|train|plane|bike|taxi|mistake|chance|heart|the way)\b|\bon (?:foot|time|purpose|holiday|vacation|sale|the phone|business)\b|\bin (?:time|advance|a hurry|trouble|fact|general|the end|a moment)\b|\bat (?:least|last|first|once|the moment|the same time)\b/],
  [23, /\b(?:each|every|another|neither|either|both) (?!of\b)\w+/],
  // Cấp A1
  [18, /\bwould like\b/],
  [10, re(String.raw`(?:\b(?:am|is|are)|'m|'re|'s) ${ADV}(?!(?:going to|interesting|amazing|boring|exciting|nothing|something|anything|everything|morning|evening|king|thing|ring|spring|wedding|building|feeling|meeting)\b)\w+ing\b`)],
  [7, /^there(?: is| are| was| were|'s| isn't| aren't)\b|\b(?:is|are) there\b/],
  [13, /\b(?:always|usually|often|sometimes|never|rarely|seldom|hardly ever)\b/],
  [15, (s) => !s.endsWith('?') && /^(?:please,? )?(?:do not |let's |never |always )?(?:open|close|come|go|take|give|be|turn|sit|stand|stop|wait|look|listen|call|tell|help|try|keep|put|bring|send|check|make|get|write|read|enjoy|have|remember|follow|leave|stay|watch|pick|hold|meet|ask|pay|start|hurry|relax|calm|drive|walk|eat|drink|use|cut|add|mix|press|fill|show|pass|clean|bring|sign|speak|say|meet|join|let me)\b/.test(s)],
  [6, /^(?:this|these|those|that) (?:is|are|was|were|\w+ (?:is|are))\b/],
  [8, /\b(?:some|any|much|many|a lot of|lots of|a few|a little|how much|how many|plenty of)\b/],
  [24, /\b(?:myself|yourself|himself|herself|itself|ourselves|themselves|mine|yours|hers|ours|theirs|someone|somebody|something|anyone|anybody|anything|nobody|nothing|everyone|everybody|everything)\b/],
  [14, /^(?:do|does|did|are|is|am|was|were|have|has|what|where|when|why|who|how|which|whose)\b.*\?$/],
  [12, /\bat (?:\d|night\b|noon\b|midnight\b|the weekend)|\bon (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?\b|\bin (?:the (?:morning|afternoon|evening)|january|february|march|april|may|june|july|august|september|october|november|december|summer|winter|spring|autumn|fall|\d{4})\b/],
  [11, /\b(?:under|behind|next to|between|in front of|above|below|near|inside|outside) (?:the|my|your|his|her|our|their|a|an)\b|\b(?:on|in|at) the (?:table|wall|floor|desk|chair|roof|shelf|bed|sofa|couch|box|bag|drawer|fridge|corner|left|right|kitchen|bathroom|garden|room|car|street|ceiling)\b/],
  [6, /\b(?:these|those) \w+|\bthis (?:is|one|\w+ (?:is|for))\b|\bthat \w+ over there\b/],
  [16, /, (?:and|but|or|so) |\b(?!(?:either|neither)\b)\w+ (?:but|or) \w+|\b(?:i|you|he|she|we|they) \w+s? and \w+s?\b/],
]

const PAST_SIMPLE = re(String.raw`\b(?:${PAST}|was|did|didn't|had)\b`)
const PRESENT = /\b(?:am|is|are|do|does|don't|doesn't|have|has)\b|'(?:m|re|s)\b|^(?:i|you|we|they|he|she|it|my \w+|the \w+) (?:\w+ly |really |also |just )?[a-z]+\b/

export const MAX_TOPICS = 3

const QUESTION = re(String.raw`^((?:(?:what|where|when|why|how|who|which)(?: \w+)? )?)(have|has|had|is|are|am|was|were|did|does|do|will|would|can|could|should|must|may|might) (${PRON}|this \w+|that \w+|the \w+|your \w+|my \w+|[a-z]+) `)

/** Chữ thường, dấu nháy thẳng, viết đủ các dạng phủ định. */
const expand = (sentence: string) =>
  sentence
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\bwon't\b/g, 'will not')
    .replace(/\bcan't\b/g, 'can not')
    .replace(/\bshan't\b/g, 'shall not')
    .replace(/n't\b/g, ' not')
    .replace(/\s+/g, ' ')
    .trim()

/** Trả về tối đa 3 id chủ điểm của một câu, chủ điểm chính đứng đầu; câu quá ngắn thì không gắn. */
export function tagSentence(sentence: string): number[] {
  const s = expand(sentence)
  if (s.split(' ').length < 3) return []
  // Câu hỏi đảo trợ động từ lên đầu: xét thêm dạng đã trả về trật tự câu kể.
  const plain = s.endsWith('?') ? s.replace(QUESTION, '$1 $3 $2 ') : s
  const found: number[] = []
  for (const [id, test] of RULES) {
    if (found.length === MAX_TOPICS) break
    const hit = (x: string) => (test instanceof RegExp ? test.test(x) : test(x))
    if (!found.includes(id) && (hit(s) || (plain !== s && hit(plain)))) found.push(id)
  }
  if (found.length === 0) {
    if (PAST_SIMPLE.test(s)) found.push(21)
    else if (PRESENT.test(s)) found.push(9)
  }
  return found
}
