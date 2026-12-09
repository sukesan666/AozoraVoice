/**
 * 漢字のレベル判定（学習者向けの「難しい漢字だけふりがな」と作品の難しさの目安に使う）
 *
 * - 教育漢字: 学年別漢字配当表（2017年告示・2020年施行）の 1026字
 * - 常用漢字: 常用漢字表（2010年告示）の 2136字
 *   （許容字体の代わりによく使われる字形 叱・填・剥・頬 も常用漢字として扱う）
 */

const KYOIKU_KANJI =
  '一右雨円王音下火花貝学気九休玉金空月犬見五口校左三山子四糸字耳七車手十出女小上森人水正生青夕石赤千川先早草足村大男竹中虫' +
  '町天田土二日入年白八百文木本名目立力林六引羽雲園遠何科夏家歌画回会海絵外角楽活間丸岩顔汽記帰弓牛魚京強教近兄形計元言原戸' +
  '古午後語工公広交光考行高黄合谷国黒今才細作算止市矢姉思紙寺自時室社弱首秋週春書少場色食心新親図数西声星晴切雪船線前組走多' +
  '太体台地池知茶昼長鳥朝直通弟店点電刀冬当東答頭同道読内南肉馬売買麦半番父風分聞米歩母方北毎妹万明鳴毛門夜野友用曜来里理話' +
  '悪安暗医委意育員院飲運泳駅央横屋温化荷界開階寒感漢館岸起期客究急級宮球去橋業曲局銀区苦具君係軽血決研県庫湖向幸港号根祭皿' +
  '仕死使始指歯詩次事持式実写者主守取酒受州拾終習集住重宿所暑助昭消商章勝乗植申身神真深進世整昔全相送想息速族他打対待代第題' +
  '炭短談着注柱丁帳調追定庭笛鉄転都度投豆島湯登等動童農波配倍箱畑発反坂板皮悲美鼻筆氷表秒病品負部服福物平返勉放味命面問役薬' +
  '由油有遊予羊洋葉陽様落流旅両緑礼列練路和愛案以衣位茨印英栄媛塩岡億加果貨課芽賀改械害街各覚潟完官管関観願岐希季旗器機議求' +
  '泣給挙漁共協鏡競極熊訓軍郡群径景芸欠結建健験固功好香候康佐差菜最埼材崎昨札刷察参産散残氏司試児治滋辞鹿失借種周祝順初松笑' +
  '唱焼照城縄臣信井成省清静席積折節説浅戦選然争倉巣束側続卒孫帯隊達単置仲沖兆低底的典伝徒努灯働特徳栃奈梨熱念敗梅博阪飯飛必' +
  '票標不夫付府阜富副兵別辺変便包法望牧末満未民無約勇要養浴利陸良料量輪類令冷例連老労録圧囲移因永営衛易益液演応往桜可仮価河' +
  '過快解格確額刊幹慣眼紀基寄規喜技義逆久旧救居許境均禁句型経潔件険検限現減故個護効厚耕航鉱構興講告混査再災妻採際在財罪殺雑' +
  '酸賛士支史志枝師資飼示似識質舎謝授修述術準序招証象賞条状常情織職制性政勢精製税責績接設絶祖素総造像増則測属率損貸態団断築' +
  '貯張停提程適統堂銅導得毒独任燃能破犯判版比肥非費備評貧布婦武復複仏粉編弁保墓報豊防貿暴脈務夢迷綿輸余容略留領歴胃異遺域宇' +
  '映延沿恩我灰拡革閣割株干巻看簡危机揮貴疑吸供胸郷勤筋系敬警劇激穴券絹権憲源厳己呼誤后孝皇紅降鋼刻穀骨困砂座済裁策冊蚕至私' +
  '姿視詞誌磁射捨尺若樹収宗就衆従縦縮熟純処署諸除承将傷障蒸針仁垂推寸盛聖誠舌宣専泉洗染銭善奏窓創装層操蔵臓存尊退宅担探誕段' +
  '暖値宙忠著庁頂腸潮賃痛敵展討党糖届難乳認納脳派拝背肺俳班晩否批秘俵腹奮並陛閉片補暮宝訪亡忘棒枚幕密盟模訳郵優預幼欲翌乱卵' +
  '覧裏律臨朗論';

const JOYO_KANJI =
  '亜哀挨愛曖悪握圧扱宛嵐安案暗以衣位囲医依委威為畏胃尉異移萎偉椅彙意違維慰遺緯域育一壱逸茨芋引印因咽姻員院淫陰飲隠韻右宇羽' +
  '雨唄鬱畝浦運雲永泳英映栄営詠影鋭衛易疫益液駅悦越謁閲円延沿炎怨宴媛援園煙猿遠鉛塩演縁艶汚王凹央応往押旺欧殴桜翁奥横岡屋億' +
  '憶臆虞乙俺卸音恩温穏下化火加可仮何花佳価果河苛科架夏家荷華菓貨渦過嫁暇禍靴寡歌箇稼課蚊牙瓦我画芽賀雅餓介回灰会快戒改怪拐' +
  '悔海界皆械絵開階塊楷解潰壊懐諧貝外劾害崖涯街慨蓋該概骸垣柿各角拡革格核殻郭覚較隔閣確獲嚇穫学岳楽額顎掛潟括活喝渇割葛滑褐' +
  '轄且株釜鎌刈干刊甘汗缶完肝官冠巻看陥乾勘患貫寒喚堪換敢棺款間閑勧寛幹感漢慣管関歓監緩憾還館環簡観韓艦鑑丸含岸岩玩眼頑顔願' +
  '企伎危机気岐希忌汽奇祈季紀軌既記起飢鬼帰基寄規亀喜幾揮期棋貴棄毀旗器畿輝機騎技宜偽欺義疑儀戯擬犠議菊吉喫詰却客脚逆虐九久' +
  '及弓丘旧休吸朽臼求究泣急級糾宮救球給嗅窮牛去巨居拒拠挙虚許距魚御漁凶共叫狂京享供協況峡挟狭恐恭胸脅強教郷境橋矯鏡競響驚仰' +
  '暁業凝曲局極玉巾斤均近金菌勤琴筋僅禁緊錦謹襟吟銀区句苦駆具惧愚空偶遇隅串屈掘窟熊繰君訓勲薫軍郡群兄刑形系径茎係型契計恵啓' +
  '掲渓経蛍敬景軽傾携継詣慶憬稽憩警鶏芸迎鯨隙劇撃激桁欠穴血決結傑潔月犬件見券肩建研県倹兼剣拳軒健険圏堅検嫌献絹遣権憲賢謙鍵' +
  '繭顕験懸元幻玄言弦限原現舷減源厳己戸古呼固股虎孤弧故枯個庫湖雇誇鼓錮顧五互午呉後娯悟碁語誤護口工公勾孔功巧広甲交光向后好' +
  '江考行坑孝抗攻更効幸拘肯侯厚恒洪皇紅荒郊香候校耕航貢降高康控梗黄喉慌港硬絞項溝鉱構綱酵稿興衡鋼講購乞号合拷剛傲豪克告谷刻' +
  '国黒穀酷獄骨駒込頃今困昆恨根婚混痕紺魂墾懇左佐沙査砂唆差詐鎖座挫才再災妻采砕宰栽彩採済祭斎細菜最裁債催塞歳載際埼在材剤財' +
  '罪崎作削昨柵索策酢搾錯咲冊札刷刹拶殺察撮擦雑皿三山参桟蚕惨産傘散算酸賛残斬暫士子支止氏仕史司四市矢旨死糸至伺志私使刺始姉' +
  '枝祉肢姿思指施師恣紙脂視紫詞歯嗣試詩資飼誌雌摯賜諮示字寺次耳自似児事侍治持時滋慈辞磁餌璽鹿式識軸七𠮟失室疾執湿嫉漆質実芝' +
  '写社車舎者射捨赦斜煮遮謝邪蛇尺借酌釈爵若弱寂手主守朱取狩首殊珠酒腫種趣寿受呪授需儒樹収囚州舟秀周宗拾秋臭修袖終羞習週就衆' +
  '集愁酬醜蹴襲十汁充住柔重従渋銃獣縦叔祝宿淑粛縮塾熟出述術俊春瞬旬巡盾准殉純循順準潤遵処初所書庶暑署緒諸女如助序叙徐除小升' +
  '少召匠床抄肖尚招承昇松沼昭宵将消症祥称笑唱商渉章紹訟勝掌晶焼焦硝粧詔証象傷奨照詳彰障憧衝賞償礁鐘上丈冗条状乗城浄剰常情場' +
  '畳蒸縄壌嬢錠譲醸色拭食植殖飾触嘱織職辱尻心申伸臣芯身辛侵信津神唇娠振浸真針深紳進森診寝慎新審震薪親人刃仁尽迅甚陣尋腎須図' +
  '水吹垂炊帥粋衰推酔遂睡穂随髄枢崇数据杉裾寸瀬是井世正生成西声制姓征性青斉政星牲省凄逝清盛婿晴勢聖誠精製誓静請整醒税夕斥石' +
  '赤昔析席脊隻惜戚責跡積績籍切折拙窃接設雪摂節説舌絶千川仙占先宣専泉浅洗染扇栓旋船戦煎羨腺詮践箋銭潜線遷選薦繊鮮全前善然禅' +
  '漸膳繕狙阻祖租素措粗組疎訴塑遡礎双壮早争走奏相荘草送倉捜挿桑巣掃曹曽爽窓創喪痩葬装僧想層総遭槽踪操燥霜騒藻造像増憎蔵贈臓' +
  '即束足促則息捉速側測俗族属賊続卒率存村孫尊損遜他多汰打妥唾堕惰駄太対体耐待怠胎退帯泰堆袋逮替貸隊滞態戴大代台第題滝宅択沢' +
  '卓拓託濯諾濁但達脱奪棚誰丹旦担単炭胆探淡短嘆端綻誕鍛団男段断弾暖談壇地池知値恥致遅痴稚置緻竹畜逐蓄築秩窒茶着嫡中仲虫沖宙' +
  '忠抽注昼柱衷酎鋳駐著貯丁弔庁兆町長挑帳張彫眺釣頂鳥朝貼超腸跳徴嘲潮澄調聴懲直勅捗沈珍朕陳賃鎮追椎墜通痛塚漬坪爪鶴低呈廷弟' +
  '定底抵邸亭貞帝訂庭逓停偵堤提程艇締諦泥的笛摘滴適敵溺迭哲鉄徹撤天典店点展添転塡田伝殿電斗吐妬徒途都渡塗賭土奴努度怒刀冬灯' +
  '当投豆東到逃倒凍唐島桃討透党悼盗陶塔搭棟湯痘登答等筒統稲踏糖頭謄藤闘騰同洞胴動堂童道働銅導瞳峠匿特得督徳篤毒独読栃凸突届' +
  '屯豚頓貪鈍曇丼那奈内梨謎鍋南軟難二尼弐匂肉虹日入乳尿任妊忍認寧熱年念捻粘燃悩納能脳農濃把波派破覇馬婆罵拝杯背肺俳配排敗廃' +
  '輩売倍梅培陪媒買賠白伯拍泊迫剝舶博薄麦漠縛爆箱箸畑肌八鉢発髪伐抜罰閥反半氾犯帆汎伴判坂阪板版班畔般販斑飯搬煩頒範繁藩晩番' +
  '蛮盤比皮妃否批彼披肥非卑飛疲秘被悲扉費碑罷避尾眉美備微鼻膝肘匹必泌筆姫百氷表俵票評漂標苗秒病描猫品浜貧賓頻敏瓶不夫父付布' +
  '扶府怖阜附訃負赴浮婦符富普腐敷膚賦譜侮武部舞封風伏服副幅復福腹複覆払沸仏物粉紛雰噴墳憤奮分文聞丙平兵併並柄陛閉塀幣弊蔽餅' +
  '米壁璧癖別蔑片辺返変偏遍編弁便勉歩保哺捕補舗母募墓慕暮簿方包芳邦奉宝抱放法泡胞俸倣峰砲崩訪報蜂豊飽褒縫亡乏忙坊妨忘防房肪' +
  '某冒剖紡望傍帽棒貿貌暴膨謀頰北木朴牧睦僕墨撲没勃堀本奔翻凡盆麻摩磨魔毎妹枚昧埋幕膜枕又末抹万満慢漫未味魅岬密蜜脈妙民眠矛' +
  '務無夢霧娘名命明迷冥盟銘鳴滅免面綿麺茂模毛妄盲耗猛網目黙門紋問冶夜野弥厄役約訳薬躍闇由油喩愉諭輸癒唯友有勇幽悠郵湧猶裕遊' +
  '雄誘憂融優与予余誉預幼用羊妖洋要容庸揚揺葉陽溶腰様瘍踊窯養擁謡曜抑沃浴欲翌翼拉裸羅来雷頼絡落酪辣乱卵覧濫藍欄吏利里理痢裏' +
  '履璃離陸立律慄略柳流留竜粒隆硫侶旅虜慮了両良料涼猟陵量僚領寮療瞭糧力緑林厘倫輪隣臨瑠涙累塁類令礼冷励戻例鈴零霊隷齢麗暦歴' +
  '列劣烈裂恋連廉練錬呂炉賂路露老労弄郎朗浪廊楼漏籠六録麓論和話賄脇惑枠湾腕';

const JOYO_SUBSTITUTE_GLYPHS = '叱填剥頬';

const KYOIKU_SET = new Set(Array.from(KYOIKU_KANJI));
const JOYO_SET = new Set([...Array.from(JOYO_KANJI), ...Array.from(JOYO_SUBSTITUTE_GLYPHS)]);

/** 踊り字（々・〻）は直前の字と同じ扱いにするため、漢字の判定から外す */
const ITERATION_MARKS = new Set(['々', '〻']);
const HAN_RE = /\p{Script=Han}/u;

export type KanjiLevel = 'kyoiku' | 'joyo' | 'hyogai';

export function isKanjiChar(ch: string): boolean {
  return HAN_RE.test(ch) && !ITERATION_MARKS.has(ch);
}

export function getKanjiLevel(ch: string): KanjiLevel {
  if (KYOIKU_SET.has(ch)) return 'kyoiku';
  if (JOYO_SET.has(ch)) return 'joyo';
  return 'hyogai';
}

/**
 * ふりがなをつける漢字の範囲
 * - all: 漢字を含む語すべて
 * - non-kyoiku: 小学校で習わない漢字（教育漢字以外）を含む語だけ
 * - non-joyo: 常用漢字以外の漢字を含む語だけ
 */
export type FuriganaLevel = 'all' | 'non-kyoiku' | 'non-joyo';

export function isFuriganaLevel(value: unknown): value is FuriganaLevel {
  return value === 'all' || value === 'non-kyoiku' || value === 'non-joyo';
}

/** 語（形態素の表層形）にふりがなをつけるかどうか */
export function needsFurigana(surface: string, level: FuriganaLevel = 'all'): boolean {
  let hasKanji = false;
  for (const ch of Array.from(surface)) {
    if (!isKanjiChar(ch)) continue;
    hasKanji = true;
    if (level === 'all') return true;
    const kanjiLevel = getKanjiLevel(ch);
    if (level === 'non-kyoiku' && kanjiLevel !== 'kyoiku') return true;
    if (level === 'non-joyo' && kanjiLevel === 'hyogai') return true;
  }
  return level === 'all' && hasKanji;
}

export type DifficultyLevel = 1 | 2 | 3 | 4;

export interface TextDifficulty {
  /** 1: やさしい / 2: ふつう / 3: むずかしい / 4: とてもむずかしい */
  level: DifficultyLevel;
  /** 目安の点数（0〜100） */
  score: number;
  /** 文字（記号・空白を除く）のうち漢字の割合 */
  kanjiRatio: number;
  /** 漢字のうち小学校で習わない漢字の割合 */
  nonKyoikuRatio: number;
  /** 漢字のうち常用漢字以外の割合 */
  hyogaiRatio: number;
  /** 1行（文）あたりの平均文字数 */
  avgSentenceLength: number;
  /** 使われている漢字の種類の数 */
  uniqueKanji: number;
}

const LETTER_RE = /[\p{L}\p{N}]/u;

/**
 * 作品の難しさの目安を、漢字の割合・漢字のレベル・文の長さから計算する。
 * 学習者が読む作品を選ぶための大まかな目安で、厳密な指標ではない。
 */
export function computeTextDifficulty(
  lines: ReadonlyArray<{ displayText: string; type?: string }>,
): TextDifficulty | null {
  let letters = 0;
  let kanji = 0;
  let nonKyoiku = 0;
  let hyogai = 0;
  let sentenceCount = 0;
  let sentenceLetters = 0;
  const uniqueKanji = new Set<string>();

  for (const line of lines) {
    if (line.type === 'chapter') continue;
    let lineLetters = 0;
    for (const ch of Array.from(line.displayText)) {
      if (!LETTER_RE.test(ch)) continue;
      lineLetters++;
      if (!isKanjiChar(ch)) continue;
      kanji++;
      uniqueKanji.add(ch);
      const level = getKanjiLevel(ch);
      if (level !== 'kyoiku') nonKyoiku++;
      if (level === 'hyogai') hyogai++;
    }
    if (lineLetters > 0) {
      letters += lineLetters;
      sentenceCount++;
      sentenceLetters += lineLetters;
    }
  }

  if (letters === 0 || sentenceCount === 0) return null;

  const kanjiRatio = kanji / letters;
  const nonKyoikuRatio = kanji > 0 ? nonKyoiku / kanji : 0;
  const hyogaiRatio = kanji > 0 ? hyogai / kanji : 0;
  const avgSentenceLength = sentenceLetters / sentenceCount;

  // 各要素を 0〜1 にそろえてから重み付けする（漢字の割合 50%以上・表外字 15%以上・
  // 1文 60字以上 などを「とても難しい」側の上限とみなす）
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  const score = Math.round(
    100 *
      (0.25 * clamp01(kanjiRatio / 0.5) +
        0.25 * clamp01(nonKyoikuRatio / 0.5) +
        0.3 * clamp01(hyogaiRatio / 0.15) +
        0.2 * clamp01(avgSentenceLength / 60)),
  );
  const level: DifficultyLevel = score < 35 ? 1 : score < 55 ? 2 : score < 75 ? 3 : 4;

  return {
    level,
    score,
    kanjiRatio,
    nonKyoikuRatio,
    hyogaiRatio,
    avgSentenceLength,
    uniqueKanji: uniqueKanji.size,
  };
}
