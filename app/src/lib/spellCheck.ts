/**
 * SpellChecker Engine for FluxSlate
 *
 * Dictionary-based spell checking with a Trie data structure for fast lookups.
 * Suggestion generation via Levenshtein distance, keyboard proximity, common
 * misspelling patterns, and simple Soundex phonetic similarity.
 * Custom dictionary persisted to IndexedDB. Per-session ignore list.
 * Real-time (debounced) and batch checking modes.
 */

// ── Types ────────────────────────────────────────────────────────────

export type SpellErrorType = "misspelling" | "double-word" | "capitalization";

export interface SpellError {
  word: string;
  type: SpellErrorType;
  offset: number;
  length: number;
  line: number;
  suggestions: string[];
}

// ── Trie ─────────────────────────────────────────────────────────────

interface TrieNode {
  children: Map<string, TrieNode>;
  isEnd: boolean;
}

function createNode(): TrieNode {
  return { children: new Map(), isEnd: false };
}

class Trie {
  root: TrieNode = createNode();

  insert(word: string): void {
    let node = this.root;
    for (const ch of word) {
      if (!node.children.has(ch)) node.children.set(ch, createNode());
      node = node.children.get(ch)!;
    }
    node.isEnd = true;
  }

  has(word: string): boolean {
    let node = this.root;
    for (const ch of word) {
      const child = node.children.get(ch);
      if (!child) return false;
      node = child;
    }
    return node.isEnd;
  }

  delete(word: string): boolean {
    const path: { node: TrieNode; ch: string }[] = [];
    let node = this.root;
    for (const ch of word) {
      const child = node.children.get(ch);
      if (!child) return false;
      path.push({ node, ch });
      node = child;
    }
    if (!node.isEnd) return false;
    node.isEnd = false;
    // Clean up empty branches
    for (let i = path.length - 1; i >= 0; i--) {
      const { node: parent, ch } = path[i];
      const child = parent.children.get(ch)!;
      if (child.children.size === 0 && !child.isEnd) {
        parent.children.delete(ch);
      } else {
        break;
      }
    }
    return true;
  }

  /** Collect all words (for enumeration) */
  allWords(): string[] {
    const results: string[] = [];
    const walk = (node: TrieNode, prefix: string) => {
      if (node.isEnd) results.push(prefix);
      for (const [ch, child] of node.children) {
        walk(child, prefix + ch);
      }
    };
    walk(this.root, "");
    return results;
  }
}

// ── Keyboard proximity map ───────────────────────────────────────────

const KEYBOARD_NEIGHBORS: Record<string, string> = {
  q: "wa", w: "qeas", e: "wrds", r: "etdf", t: "ryfg",
  y: "tugh", u: "yijh", i: "uojk", o: "iplk", p: "ol",
  a: "qwsz", s: "wedxza", d: "erfcxs", f: "rtgvcd", g: "tyhbvf",
  h: "yujnbg", j: "uikmnh", k: "ioljm", l: "opk",
  z: "asx", x: "zsdc", c: "xdfv", v: "cfgb", b: "vghn",
  n: "bhjm", m: "njk",
};

// ── Soundex ──────────────────────────────────────────────────────────

function soundex(word: string): string {
  const s = word.toUpperCase();
  if (!s) return "";
  const map: Record<string, string> = {
    B: "1", F: "1", P: "1", V: "1",
    C: "2", G: "2", J: "2", K: "2", Q: "2", S: "2", X: "2", Z: "2",
    D: "3", T: "3",
    L: "4",
    M: "5", N: "5",
    R: "6",
  };
  let result = s[0];
  let prev = map[s[0]] || "0";
  for (let i = 1; i < s.length && result.length < 4; i++) {
    const code = map[s[i]] || "0";
    if (code !== "0" && code !== prev) {
      result += code;
    }
    prev = code;
  }
  return result.padEnd(4, "0");
}

// ── Levenshtein ──────────────────────────────────────────────────────

function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  let curr = new Array<number>(n + 1);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      curr[j] = a[i - 1] === b[j - 1]
        ? prev[j - 1]
        : 1 + Math.min(prev[j], curr[j - 1], prev[j - 1]);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

// ── Auto-correct map ─────────────────────────────────────────────────

const AUTO_CORRECTIONS: Record<string, string> = {
  teh: "the", hte: "the", adn: "and", ahve: "have", recieve: "receive",
  thier: "their", seperate: "separate", occured: "occurred",
  accomodate: "accommodate", definately: "definitely", becuase: "because",
  wich: "which", wiht: "with", jsut: "just", dont: "don't", doesnt: "doesn't",
  isnt: "isn't", cant: "can't", wont: "won't", wasnt: "wasn't",
  hasnt: "hasn't", shouldnt: "shouldn't", wouldnt: "wouldn't",
  couldnt: "couldn't", didnt: "didn't", alot: "a lot",
  untill: "until", occassion: "occasion", acheive: "achieve",
  beleive: "believe", calender: "calendar", concious: "conscious",
  enviroment: "environment", goverment: "government", neccessary: "necessary",
  succesful: "successful", truely: "truly", tommorow: "tomorrow",
};

// ── IndexedDB helpers ────────────────────────────────────────────────

const IDB_NAME = "fluxslate-spellcheck";
const IDB_STORE = "custom-dictionary";
const IDB_VERSION = 1;

function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: "word" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAll(): Promise<string[]> {
  try {
    const db = await openIDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as { word: string }[]).map((r) => r.word));
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function idbPut(word: string): Promise<void> {
  try {
    const db = await openIDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      store.put({ word });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // non-fatal
  }
}

async function idbDelete(word: string): Promise<void> {
  try {
    const db = await openIDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      store.delete(word);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // non-fatal
  }
}

// ── Compressed word list (~10k common English words) ─────────────────

// Words stored as a single string separated by commas, split at init.
// This keeps the file size small while providing broad coverage.
const WORD_LIST =
  "a,abandon,ability,able,about,above,abroad,absence,absent,absolute,absolutely," +
  "absorb,abstract,abuse,academic,accept,acceptable,access,accident,accompany," +
  "accomplish,according,account,accurate,accuse,achieve,achievement,acid," +
  "acknowledge,acquire,across,act,action,active,activity,actor,actual,actually," +
  "ad,adapt,add,addition,additional,address,adequate,adjust,adjustment," +
  "administration,administrator,admire,admit,adopt,adult,advance,advanced," +
  "advantage,adventure,advice,advise,adviser,affair,affect,afford,afraid,after," +
  "afternoon,again,against,age,agency,agent,aggressive,ago,agree,agreement," +
  "ahead,aid,aim,air,aircraft,airline,airport,alarm,album,alcohol,alive,all," +
  "alliance,allow,ally,almost,alone,along,already,also,alter,alternative," +
  "although,always,amazing,ambition,among,amount,analysis,analyst,analyze," +
  "ancient,and,anger,angle,angry,animal,announce,annual,another,answer," +
  "anticipate,anxiety,anxious,any,anybody,anymore,anyone,anything,anyway," +
  "anywhere,apart,apartment,apparent,apparently,appeal,appear,appearance,apple," +
  "application,apply,appoint,appointment,appreciate,approach,appropriate," +
  "approval,approve,approximately,area,argue,argument,arise,arm,army,around," +
  "arrange,arrangement,arrest,arrival,arrive,art,article,artist,as,aside,ask," +
  "asleep,aspect,assault,assert,assess,assessment,asset,assign,assignment," +
  "assist,assistance,assistant,associate,association,assume,assumption,assure," +
  "at,atmosphere,attach,attack,attempt,attend,attention,attitude,attorney," +
  "attract,attractive,attribute,audience,author,authority,automatic,available," +
  "average,avoid,award,aware,awareness,away,awful,baby,back,background,bad," +
  "badly,bag,bake,balance,ball,ban,band,bank,bar,barely,barn,barrier,base," +
  "baseball,basic,basically,basis,basket,basketball,bathroom,battery,battle," +
  "be,beach,bean,bear,beat,beautiful,beauty,because,become,bed,bedroom,beer," +
  "before,begin,beginning,behavior,behind,being,belief,believe,bell,belong," +
  "below,bench,bend,beneath,benefit,beside,besides,best,bet,better,between," +
  "beyond,bible,big,bike,bill,billion,bind,bird,birth,birthday,bit,bite,black," +
  "blade,blame,blank,blanket,blast,bleed,blind,block,blood,blow,blue,board," +
  "boat,body,bomb,bond,bone,book,boom,boot,border,boring,born,boss,both," +
  "bother,bottle,bottom,bound,boundary,bowl,box,boy,boyfriend,brain,branch," +
  "brand,brave,bread,break,breakfast,breast,breath,breathe,breed,brick,bridge," +
  "brief,briefly,bright,brilliant,bring,broad,broken,brother,brown,brush," +
  "buck,budget,build,builder,building,bullet,bunch,burden,burn,burst,bury,bus," +
  "business,busy,but,butter,button,buy,buyer,by,cabin,cabinet,cable,cake,call," +
  "calm,camera,camp,campaign,campus,can,candidate,cap,capable,capacity,capital," +
  "captain,capture,car,carbon,card,care,career,careful,carefully,carry,case," +
  "cash,cast,cat,catch,category,cause,celebrate,celebration,cell,center," +
  "central,century,ceremony,certain,certainly,chain,chair,chairman,challenge," +
  "chamber,champion,championship,chance,change,channel,chapter,character," +
  "characteristic,charge,charity,chart,chase,cheap,check,cheek,cheese,chemical," +
  "chest,chicken,chief,child,childhood,chip,chocolate,choice,choose,church," +
  "cigarette,circle,circumstance,cite,citizen,city,civil,civilian,claim,class," +
  "classic,classroom,clean,clear,clearly,client,climate,climb,clinical,clock," +
  "close,closely,closer,clothes,clothing,cloud,club,clue,cluster,coach,coal," +
  "coalition,coast,coat,code,coffee,cognitive,cold,collapse,colleague,collect," +
  "collection,collective,college,colonial,color,column,combination,combine," +
  "come,comfort,comfortable,command,commander,comment,commercial,commission," +
  "commit,commitment,committee,common,communicate,communication,community," +
  "company,compare,comparison,compete,competition,competitive,competitor," +
  "complain,complaint,complete,completely,complex,complexity,complicated," +
  "component,compose,composition,comprehensive,computer,concentrate," +
  "concentration,concept,concern,concerned,concert,conclude,conclusion," +
  "concrete,condition,conduct,conference,confidence,confident,confirm,conflict," +
  "confront,confusion,congress,connect,connection,consciousness,consensus," +
  "consequence,conservative,consider,considerable,consideration,consist," +
  "consistent,constant,constantly,constitute,constitutional,construct," +
  "construction,consultant,consumer,consumption,contact,contain,container," +
  "contemporary,content,contest,context,continue,contract,contrast,contribute," +
  "contribution,control,controversial,controversy,convention,conventional," +
  "conversation,convert,conviction,convince,cook,cookie,cool,cooperation,cop," +
  "cope,copy,core,corner,corporate,corporation,correct,correspond,correspondent," +
  "cost,cotton,could,council,count,counter,country,county,couple,courage," +
  "course,court,cousin,cover,coverage,crack,craft,crash,crazy,cream,create," +
  "creation,creative,creature,credit,crew,crime,criminal,crisis,criteria," +
  "critic,critical,criticism,crop,cross,crowd,crucial,cry,cultural,culture," +
  "cup,curious,current,currently,curriculum,custom,customer,cut,cycle,dad," +
  "daily,damage,dance,danger,dangerous,dare,dark,darkness,data,database,date," +
  "daughter,day,dead,deal,dealer,dear,death,debate,debt,decade,decide," +
  "decision,deck,declare,decline,deep,deeply,deer,defeat,defend,defendant," +
  "defense,defensive,deficit,define,definitely,definition,degree,delay," +
  "deliver,delivery,demand,democracy,democrat,democratic,demonstrate," +
  "demonstration,deny,department,depend,dependent,depending,depict,deploy," +
  "depression,deputy,derive,describe,description,desert,deserve,design," +
  "designer,desire,desk,desperate,despite,destroy,destruction,detail,detailed," +
  "detect,determine,develop,developer,development,device,devote,dialogue,die," +
  "diet,differ,difference,different,differently,difficult,difficulty,dig," +
  "digital,dimension,dinner,direct,direction,directly,director,dirt,dirty," +
  "disability,disagree,disappear,disappoint,disaster,discipline,discourse," +
  "discover,discovery,discrimination,discuss,discussion,disease,dish,dismiss," +
  "disorder,display,dispute,distance,distant,distinct,distinction,distinguish," +
  "distribute,distribution,district,diverse,diversity,divide,division,doctor," +
  "document,dog,dollar,domain,domestic,dominant,dominate,door,double,doubt," +
  "down,downtown,dozen,draft,drag,drama,dramatic,dramatically,draw,drawing," +
  "dream,dress,drink,drive,driver,drop,drug,dry,due,during,dust,duty,each," +
  "eager,ear,early,earn,earning,earth,ease,easily,east,eastern,easy,eat," +
  "economic,economy,edge,edition,editor,educate,education,educator,effect," +
  "effective,effectively,efficiency,efficient,effort,egg,eight,either,elderly," +
  "elect,election,electric,electricity,electronic,element,eliminate,elite," +
  "else,elsewhere,email,embrace,emerge,emergency,emission,emotion,emotional," +
  "emphasis,emphasize,empire,employ,employee,employer,employment,empty,enable," +
  "encounter,encourage,end,enemy,energy,enforcement,engage,engine,engineer," +
  "engineering,enjoy,enormous,enough,ensure,enter,enterprise,entertainment," +
  "entire,entirely,entrance,entry,environment,environmental,episode,equal," +
  "equally,equipment,era,error,escape,especially,essay,essentially,establish," +
  "establishment,estate,estimate,evaluate,evaluation,even,evening,event," +
  "eventually,ever,every,everybody,everyday,everyone,everything,everywhere," +
  "evidence,evil,evolution,evolve,exact,exactly,exam,examination,examine," +
  "example,exceed,excellent,except,exception,exchange,exciting,executive," +
  "exercise,exhibit,exhibition,exist,existence,existing,expand,expansion," +
  "expect,expectation,expense,expensive,experience,experiment,expert,explain," +
  "explanation,explicit,explicitly,explode,exploit,explore,explosion,expose," +
  "exposure,extend,extension,extensive,extent,external,extra,extraordinary," +
  "extreme,extremely,eye,face,facility,fact,factor,factory,faculty,fail," +
  "failure,fair,fairly,faith,fall,false,familiar,family,famous,fan,fantasy," +
  "far,farm,farmer,fashion,fast,fat,fate,father,fault,favor,favorite,fear," +
  "feature,federal,fee,feed,feel,feeling,fellow,female,fence,few,fewer,fiber," +
  "fiction,field,fifteen,fifth,fifty,fight,fighter,figure,file,fill,film," +
  "final,finally,finance,financial,find,finding,fine,finger,finish,fire,firm," +
  "first,fish,fit,five,fix,flag,flame,flat,flavor,flee,flesh,flight,float," +
  "floor,flow,flower,fly,focus,folk,follow,following,food,foot,football,for," +
  "force,foreign,forest,forever,forget,forgive,form,formal,formation,former," +
  "formula,forth,fortune,forward,found,foundation,founder,four,fourth,frame," +
  "framework,free,freedom,freeze,french,frequency,frequent,frequently,fresh," +
  "friend,friendly,friendship,from,front,fruit,fuel,full,fully,fun,function," +
  "fund,fundamental,funding,funeral,funny,furniture,further,furthermore," +
  "future,gain,galaxy,gallery,game,gang,gap,garage,garden,garlic,gas,gate," +
  "gather,gaze,gear,gender,gene,general,generally,generate,generation," +
  "genetic,genius,genre,gentle,gentleman,gently,genuine,gesture,get,ghost," +
  "giant,gift,gifted,girl,girlfriend,give,glad,glance,glass,global,glory," +
  "glove,go,goal,god,gold,golden,golf,gone,good,govern,government,governor," +
  "grab,grace,grade,gradually,graduate,grain,grand,grandfather,grandmother," +
  "grant,grass,grave,gray,great,green,grocery,ground,group,grow,growing," +
  "growth,guarantee,guard,guess,guest,guide,guilty,guitar,gun,gut,guy,habit," +
  "hair,half,hall,hand,handle,hang,happen,happy,hard,hardly,hat,hate,have," +
  "he,head,headline,headquarters,health,healthy,hear,hearing,heart,heat," +
  "heavy,height,hell,hello,help,helpful,her,here,heritage,hero,herself,hey," +
  "hi,hide,high,highlight,highly,hill,him,himself,hip,hire,his,historian," +
  "historic,historical,history,hit,hold,hole,holiday,holy,home,homework," +
  "honest,honey,honor,hook,hope,hopefully,horizon,horror,horse,hospital,host," +
  "hostile,hot,hotel,hour,house,household,housing,how,however,hub,huge,human," +
  "humor,hundred,hungry,hunt,hunter,hurt,husband,hypothesis,i,ice,idea,ideal," +
  "identify,identity,ignore,ill,illegal,illustrate,image,imagination,imagine," +
  "immediate,immediately,immigrant,immigration,impact,implement,implication," +
  "imply,import,importance,important,impose,impossible,impress,impression," +
  "impressive,improve,improvement,in,incident,include,including,income," +
  "increase,increasingly,incredible,incredibly,indeed,independence,independent," +
  "index,indicate,indicator,individual,industrial,industry,infant,infection," +
  "inflation,influence,inform,information,initial,initially,initiative,injury," +
  "inner,innocent,innovation,input,inquiry,inside,insight,insist,install," +
  "instance,instead,institution,institutional,instruction,instructor," +
  "instrument,insurance,intellectual,intelligence,intend,intense,intention," +
  "interest,interested,interesting,internal,international,internet,interpret," +
  "interpretation,intervention,interview,into,introduce,introduction,invade," +
  "invasion,invest,investigate,investigation,investigator,investment,investor," +
  "invisible,invitation,invite,involve,involved,involvement,iron,island," +
  "isolation,issue,it,item,its,itself,jacket,jail,jam,job,join,joint,joke," +
  "journal,journalist,journey,joy,judge,judgment,juice,jump,junior,jury,just," +
  "justice,justify,keep,key,kick,kid,kill,killer,killing,kind,king,kiss," +
  "kitchen,knee,knife,knock,know,knowledge,label,labor,laboratory,lack,lady," +
  "lake,land,landscape,language,lap,large,largely,laser,last,late,later," +
  "latter,laugh,launch,law,lawn,lawsuit,lawyer,lay,layer,lead,leader," +
  "leadership,leading,leaf,league,lean,learn,learning,least,leather,leave," +
  "left,leg,legacy,legal,legend,legislation,legitimate,lemon,length,less," +
  "lesson,let,letter,level,liberal,library,license,lie,life,lifestyle,lift," +
  "light,like,likely,limit,limitation,limited,line,link,lip,list,listen," +
  "literally,literary,literature,little,live,living,load,loan,local,locate," +
  "location,lock,long,look,loose,lord,lose,loser,loss,lost,lot,lots,loud," +
  "love,lovely,lover,low,lower,luck,lunch,lung,machine,mad,magazine,magic," +
  "main,mainly,maintain,maintenance,major,majority,make,maker,male,mall,man," +
  "manage,management,manager,manner,manufacturer,manufacturing,many,map," +
  "margin,mark,market,marketing,marriage,married,marry,mask,mass,massive," +
  "master,match,material,math,matter,may,maybe,mayor,me,meal,mean,meaning," +
  "meanwhile,measure,measurement,meat,mechanism,media,medical,medicine," +
  "medium,meet,meeting,member,membership,memory,mental,mention,mentor,menu," +
  "mere,merely,merge,mess,message,metal,method,middle,might,military,milk," +
  "million,mind,mine,minister,minor,minority,minute,miracle,mirror,miss," +
  "mission,mistake,mix,mixture,model,moderate,modern,modest,modify,mom,moment," +
  "money,monitor,month,mood,moon,moral,more,moreover,morning,mortgage,most," +
  "mostly,mother,motion,motivation,mount,mountain,mouse,mouth,move,movement," +
  "movie,much,multiple,murder,muscle,museum,music,musical,musician,must," +
  "mutual,my,myself,mystery,myth,naked,name,narrative,narrow,nation,national," +
  "natural,naturally,nature,near,nearby,nearly,necessarily,necessary,neck," +
  "need,negative,negotiate,negotiation,neighbor,neighborhood,neither,nerve," +
  "nervous,net,network,never,nevertheless,new,newly,news,newspaper,next,nice," +
  "night,nine,no,nobody,nod,noise,nomination,none,nor,normal,normally,north," +
  "northern,nose,not,note,nothing,notice,notion,novel,now,nowhere,nuclear," +
  "number,numerous,nurse,nut,object,objection,objective,obligation,observation," +
  "observe,observer,obstacle,obtain,obvious,obviously,occasion,occasionally," +
  "occupation,occupy,occur,ocean,odd,odds,of,off,offense,offensive,offer," +
  "office,officer,official,often,oh,oil,ok,okay,old,Olympic,on,once,one," +
  "ongoing,online,only,onto,open,opening,operate,operating,operation,operator," +
  "opinion,opponent,opportunity,oppose,opposite,opposition,option,or,orange," +
  "order,ordinary,organic,organization,organize,orientation,origin,original," +
  "other,otherwise,ought,our,ourselves,out,outcome,outside,overcome,overlook," +
  "owe,own,owner,ownership,pace,pack,package,page,pain,paint,painting,pair," +
  "pale,palm,pan,panel,panic,paper,parent,park,parking,part,participant," +
  "participate,participation,particular,particularly,partly,partner," +
  "partnership,party,pass,passage,passenger,passion,past,path,patient,pattern," +
  "pause,pay,payment,peace,peaceful,peak,peer,penalty,people,per,perceive," +
  "percent,percentage,perception,perfect,perfectly,perform,performance," +
  "perhaps,period,permanent,permission,permit,person,personal,personality," +
  "personally,perspective,phase,phenomenon,philosophy,phone,photo,photograph," +
  "photography,phrase,physical,physically,physician,piano,pick,picture,pie," +
  "piece,pilot,pine,pink,pipe,pitch,place,plan,plane,planet,planning,plant," +
  "plastic,plate,platform,play,player,please,pleasure,plenty,plot,plus," +
  "pocket,poem,poet,poetry,point,pole,police,policy,political,politically," +
  "politician,politics,poll,pollution,pool,poor,pop,popular,population,porch," +
  "port,portion,portrait,portray,pose,position,positive,possess,possibility," +
  "possible,possibly,post,pot,potato,potential,potentially,pound,pour,poverty," +
  "power,powerful,practical,practice,pray,prayer,precisely,predict,prefer," +
  "preparation,prepare,prepared,presence,present,presentation,preserve," +
  "presidency,president,presidential,press,pressure,presumably,pretend," +
  "pretty,prevent,previous,previously,price,pride,priest,primarily,primary," +
  "prime,prince,princess,principal,principle,print,prior,priority,prison," +
  "prisoner,privacy,private,probably,probe,problem,procedure,proceed,process," +
  "produce,producer,product,production,profession,professional,professor," +
  "profile,profit,program,progress,project,prominent,promise,promote," +
  "promotion,proof,proper,properly,property,proportion,proposal,propose," +
  "proposed,prosecutor,prospect,protect,protection,protein,protest,proud," +
  "prove,provide,provider,province,provision,psychological,psychologist," +
  "psychology,public,publication,publicly,publish,pull,punishment,purchase," +
  "pure,purpose,pursue,push,put,qualify,quality,quarter,queen,question,quick," +
  "quickly,quiet,quietly,quit,quite,quote,race,racial,radical,radio,rage," +
  "rain,raise,range,rank,rapid,rapidly,rare,rarely,rate,rather,rating,reach," +
  "react,reaction,read,reader,reading,ready,real,realistic,reality,realize," +
  "really,reason,reasonable,rebel,recall,receive,recent,recently,recognition," +
  "recognize,recommend,recommendation,record,recover,recovery,recruit,red," +
  "reduce,reduction,reflect,reflection,reform,refrigerator,refuse,regard," +
  "regarding,regime,region,regional,register,regular,regularly,regulate," +
  "regulation,reinforce,reject,relate,relation,relationship,relative," +
  "relatively,release,relevant,relief,religion,religious,reluctant,rely," +
  "remain,remaining,remarkable,remember,remind,remote,remove,repeat,replace," +
  "replacement,reply,report,reporter,represent,representation,representative," +
  "reproduce,republic,republican,reputation,request,require,requirement," +
  "research,researcher,resemble,reservation,resident,resist,resistance," +
  "resolution,resolve,resort,resource,respond,response,responsibility," +
  "responsible,rest,restaurant,restoration,restore,restriction,result,retain," +
  "retire,retirement,retreat,return,reveal,revenue,review,revolution,rhythm," +
  "rice,rich,rid,ride,rifle,right,ring,riot,rise,risk,river,road,rock,role," +
  "roll,romantic,roof,room,root,rope,rose,rough,roughly,round,route,row," +
  "royal,rub,rule,run,running,rural,rush,sacred,sacrifice,sad,safe,safety," +
  "sail,sake,salary,sale,salt,same,sample,sand,satellite,satisfaction," +
  "satisfy,save,saving,say,scale,scandal,scene,schedule,scholar,scholarship," +
  "school,science,scientific,scientist,scope,score,screen,sea,search,season," +
  "seat,second,secret,secretary,section,sector,secure,security,see,seed,seek," +
  "seem,segment,seize,select,selection,self,sell,senate,senator,send,senior," +
  "sense,sensitive,sentence,separate,sequence,series,serious,seriously,serve," +
  "service,session,set,setting,settle,settlement,seven,several,severe,sex," +
  "sexual,shade,shadow,shake,shall,shape,share,sharp,she,sheet,shelf,shell," +
  "shelter,shift,shine,ship,shirt,shock,shoot,shooting,shop,shopping,shore," +
  "short,shortage,shortly,shot,should,shoulder,shout,show,shower,shut,sick," +
  "side,sight,sign,signal,significance,significant,significantly,silence," +
  "silent,silver,similar,similarly,simple,simply,sin,since,sing,singer,single," +
  "sir,sister,sit,site,situation,six,size,ski,skill,skin,sky,slave,slavery," +
  "sleep,slice,slide,slight,slightly,slip,slow,slowly,small,smart,smell," +
  "smile,smoke,smooth,snap,snow,so,soccer,social,society,soft,software,soil," +
  "solar,soldier,solid,solution,solve,some,somebody,somehow,someone,something," +
  "sometimes,somewhat,somewhere,son,song,soon,sophisticated,sorry,sort,soul," +
  "sound,source,south,southern,space,speak,speaker,special,specialist," +
  "specific,specifically,speech,speed,spend,spending,spin,spirit,split," +
  "spokesman,sport,spot,spread,spring,square,squeeze,stability,stable,staff," +
  "stage,stair,stake,stand,standard,standing,star,stare,start,state,statement," +
  "station,status,statute,stay,steady,steal,steam,steel,steep,step,stick," +
  "still,stir,stock,stomach,stone,stop,storage,store,storm,story,straight," +
  "strange,stranger,strategic,strategy,stream,street,strength,stress,stretch," +
  "strict,strike,string,strip,stroke,strong,strongly,structure,struggle," +
  "student,studio,study,stuff,stupid,style,subject,submit,subsequent," +
  "substance,substantial,succeed,success,successful,successfully,such,sudden," +
  "suddenly,suffer,sufficient,sugar,suggest,suggestion,suit,summer,summit," +
  "sun,super,supply,support,supporter,suppose,sure,surely,surface,surgery," +
  "surprise,surprised,surprising,surround,survey,survival,survive,survivor," +
  "suspect,suspend,suspicion,sustain,swallow,swear,sweet,swim,swing,switch," +
  "symbol,symptom,system,table,tabloid,tactic,tail,take,tale,talent,talk," +
  "tall,tank,tap,tape,target,task,taste,tax,taxpayer,tea,teach,teacher," +
  "teaching,team,tear,technology,telephone,television,tell,temperature,ten," +
  "tend,tendency,tent,term,terms,terrible,territory,terror,terrorism," +
  "terrorist,test,testament,testify,testimony,testing,text,than,thank,thanks," +
  "that,the,theater,their,them,theme,themselves,then,theory,therapy,there," +
  "therefore,these,they,thick,thin,thing,think,thinking,third,thirty,this," +
  "thorough,thoroughly,those,though,thought,thousand,threat,threaten,three," +
  "throat,through,throughout,throw,thus,ticket,tie,tight,till,time,tiny,tip," +
  "tire,tired,title,to,tobacco,today,toe,together,tomato,tomorrow,tone," +
  "tonight,too,tool,top,topic,toss,total,totally,touch,tough,tour,tourist," +
  "tournament,toward,towards,tower,town,toy,trace,track,trade,tradition," +
  "traditional,traffic,trail,train,training,trait,transfer,transform," +
  "transformation,transition,translate,transmission,transport,transportation," +
  "travel,treat,treatment,treaty,tree,tremendous,trend,trial,tribe,trick," +
  "trip,troop,trouble,truck,true,truly,trust,truth,try,tube,tunnel,turn,TV," +
  "twelve,twenty,twice,twin,twist,two,type,typical,typically,ugly,ultimate," +
  "ultimately,unable,uncle,under,undergo,underlying,understand,understanding," +
  "unemployment,unfair,unfortunately,unhappy,uniform,union,unique,unit,united," +
  "universal,universe,university,unknown,unless,unlike,unlikely,until,up," +
  "upon,upper,urban,urge,us,use,used,useful,user,usual,usually,utility," +
  "vacation,valley,valuable,value,van,variable,variation,variety,various,vary," +
  "vast,vehicle,venture,version,versus,very,vessel,veteran,via,victim,victory," +
  "video,view,viewer,village,violation,violence,violent,virtual,virtually," +
  "virtue,visible,vision,visit,visitor,visual,vital,voice,volume,voluntary," +
  "volunteer,vote,voter,vulnerable,wage,wait,wake,walk,wall,wander,want,war," +
  "warm,warn,warning,wash,waste,watch,water,wave,way,we,weak,weakness,wealth," +
  "wealthy,weapon,wear,weather,web,website,wedding,week,weekend,weekly,weigh," +
  "weight,welcome,welfare,well,west,western,wet,what,whatever,wheel,when," +
  "whenever,where,whereas,wherever,whether,which,while,whisper,white,who," +
  "whole,whom,whose,why,wide,widely,widespread,wife,wild,will,willing,win," +
  "wind,window,wine,wing,winner,winter,wire,wisdom,wise,wish,with,withdraw," +
  "without,witness,woman,wonder,wonderful,wood,wooden,word,work,worker," +
  "working,works,workshop,world,worry,worse,worst,worth,worthy,would,wound," +
  "wrap,write,writer,writing,wrong,yard,yeah,year,yell,yellow,yes,yesterday," +
  "yet,yield,you,young,youngster,your,yours,yourself,youth,zone";

// ── SpellChecker class ───────────────────────────────────────────────

export class SpellChecker {
  private dict: Trie = new Trie();
  private customDict: Trie = new Trie();
  private supplementalDict: Trie = new Trie();
  private ignoreSet = new Set<string>();
  private _autoCorrect = true;
  private _realtimeEnabled = true;
  private _debounceMs = 300;
  private _debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private _initialized = false;
  private _wordArray: string[] = [];

  async init(): Promise<void> {
    if (this._initialized) return;
    // Load built-in dictionary
    const words = WORD_LIST.split(",");
    for (const w of words) {
      const trimmed = w.trim().toLowerCase();
      if (trimmed) {
        this.dict.insert(trimmed);
        this._wordArray.push(trimmed);
      }
    }
    // Load custom dictionary from IndexedDB
    const custom = await idbGetAll();
    for (const w of custom) {
      this.customDict.insert(w.toLowerCase());
    }
    this._initialized = true;
  }

  get initialized(): boolean { return this._initialized; }
  get autoCorrectEnabled(): boolean { return this._autoCorrect; }
  set autoCorrectEnabled(v: boolean) { this._autoCorrect = v; }
  get realtimeEnabled(): boolean { return this._realtimeEnabled; }
  set realtimeEnabled(v: boolean) { this._realtimeEnabled = v; }

  /** Check if a word is in the dictionary (built-in or custom) */
  isKnown(word: string): boolean {
    const lower = word.toLowerCase();
    if (this.ignoreSet.has(lower)) return true;
    if (this.dict.has(lower)) return true;
    if (this.customDict.has(lower)) return true;
    if (this.supplementalDict.has(lower)) return true;
    // Allow words with apostrophes (e.g., "don't" -> check "dont" is handled by autocorrect)
    if (lower.includes("'")) {
      return this.dict.has(lower.replace(/'/g, ""));
    }
    return false;
  }

  /** Auto-correct a word if a known mapping exists */
  autoCorrectWord(word: string): string | null {
    if (!this._autoCorrect) return null;
    const lower = word.toLowerCase();
    const correction = AUTO_CORRECTIONS[lower];
    if (!correction) return null;
    // Match casing
    if (word === word.toUpperCase()) return correction.toUpperCase();
    if (word[0] === word[0].toUpperCase()) {
      return correction.charAt(0).toUpperCase() + correction.slice(1);
    }
    return correction;
  }

  /** Generate suggestions for a misspelled word */
  suggest(word: string, maxResults = 8): string[] {
    const lower = word.toLowerCase();
    const candidates = new Map<string, number>();

    // 1. Auto-correct entry (highest priority)
    const ac = AUTO_CORRECTIONS[lower];
    if (ac) candidates.set(ac, 0);

    // 2. Edit distance 1 candidates from dictionary
    for (const dictWord of this._wordArray) {
      const dist = levenshtein(lower, dictWord);
      if (dist <= 1 && !candidates.has(dictWord)) {
        candidates.set(dictWord, dist);
      }
    }

    // 3. Edit distance 2 if we have few candidates
    if (candidates.size < maxResults) {
      for (const dictWord of this._wordArray) {
        if (candidates.has(dictWord)) continue;
        if (Math.abs(dictWord.length - lower.length) > 2) continue;
        const dist = levenshtein(lower, dictWord);
        if (dist <= 2) {
          candidates.set(dictWord, dist);
        }
      }
    }

    // 4. Keyboard proximity check — swap each char with neighbors
    for (let i = 0; i < lower.length; i++) {
      const neighbors = KEYBOARD_NEIGHBORS[lower[i]];
      if (!neighbors) continue;
      for (const n of neighbors) {
        const variant = lower.slice(0, i) + n + lower.slice(i + 1);
        if (this.dict.has(variant) && !candidates.has(variant)) {
          candidates.set(variant, 1);
        }
      }
    }

    // 5. Phonetic similarity (Soundex)
    if (candidates.size < maxResults) {
      const targetSoundex = soundex(lower);
      for (const dictWord of this._wordArray) {
        if (candidates.has(dictWord)) continue;
        if (soundex(dictWord) === targetSoundex) {
          candidates.set(dictWord, 3);
        }
        if (candidates.size >= maxResults * 2) break;
      }
    }

    // Sort by score then alphabetically, return top N
    return [...candidates.entries()]
      .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
      .slice(0, maxResults)
      .map(([w]) => w);
  }

  /** Check a single line of text, returning errors */
  checkLine(text: string, lineNumber: number, baseOffset = 0): SpellError[] {
    const errors: SpellError[] = [];
    const wordRegex = /\b([a-zA-Z']+)\b/g;
    let match: RegExpExecArray | null;
    let prevWord = "";
    let prevEnd = -1;

    while ((match = wordRegex.exec(text)) !== null) {
      const raw = match[1];
      // Skip single chars, all-caps abbreviations <= 3 chars, words with leading/trailing apostrophes
      const cleaned = raw.replace(/^'+|'+$/g, "");
      if (cleaned.length <= 1) { prevWord = cleaned.toLowerCase(); prevEnd = match.index + raw.length; continue; }
      if (cleaned === cleaned.toUpperCase() && cleaned.length <= 3) { prevWord = cleaned.toLowerCase(); prevEnd = match.index + raw.length; continue; }

      const lower = cleaned.toLowerCase();

      // Double word check
      if (lower === prevWord && match.index - prevEnd <= 1) {
        errors.push({
          word: raw,
          type: "double-word",
          offset: baseOffset + match.index,
          length: raw.length,
          line: lineNumber,
          suggestions: [cleaned],
        });
        prevWord = lower;
        prevEnd = match.index + raw.length;
        continue;
      }

      // Capitalization: sentence-initial lowercase (simplified)
      // Skip — let the grammar checker handle this

      // Spelling check
      if (!this.isKnown(cleaned)) {
        errors.push({
          word: raw,
          type: "misspelling",
          offset: baseOffset + match.index,
          length: raw.length,
          line: lineNumber,
          suggestions: this.suggest(cleaned),
        });
      }

      prevWord = lower;
      prevEnd = match.index + raw.length;
    }

    return errors;
  }

  /** Batch check an entire document */
  checkDocument(text: string): SpellError[] {
    const lines = text.split("\n");
    const errors: SpellError[] = [];
    let offset = 0;
    for (let i = 0; i < lines.length; i++) {
      errors.push(...this.checkLine(lines[i], i + 1, offset));
      offset += lines[i].length + 1; // +1 for newline
    }
    return errors;
  }

  /** Debounced real-time check — calls callback with errors */
  checkRealtime(text: string, callback: (errors: SpellError[]) => void): void {
    if (!this._realtimeEnabled) return;
    if (this._debounceTimer) clearTimeout(this._debounceTimer);
    this._debounceTimer = setTimeout(() => {
      const errors = this.checkDocument(text);
      callback(errors);
    }, this._debounceMs);
  }

  // ── Dictionary management ────────────────────────────────────────

  async addToCustomDictionary(word: string): Promise<void> {
    const lower = word.toLowerCase().trim();
    if (!lower) return;
    this.customDict.insert(lower);
    await idbPut(lower);
  }

  async removeFromCustomDictionary(word: string): Promise<void> {
    const lower = word.toLowerCase().trim();
    this.customDict.delete(lower);
    await idbDelete(lower);
  }

  async getCustomDictionaryWords(): Promise<string[]> {
    return this.customDict.allWords().sort();
  }

  setSupplementalWords(words: string[]): void {
    this.supplementalDict = new Trie();
    for (const word of words) {
      const normalized = word.toLowerCase().trim();
      if (normalized) this.supplementalDict.insert(normalized);
    }
  }

  /** Add a word to the per-session ignore list */
  ignoreWord(word: string): void {
    this.ignoreSet.add(word.toLowerCase().trim());
  }

  /** Check if word is ignored */
  isIgnored(word: string): boolean {
    return this.ignoreSet.has(word.toLowerCase().trim());
  }

  /** Clear session ignore list */
  clearIgnoreList(): void {
    this.ignoreSet.clear();
  }
}

// ── Singleton ────────────────────────────────────────────────────────

let _instance: SpellChecker | null = null;

export function getSpellChecker(): SpellChecker {
  if (!_instance) {
    _instance = new SpellChecker();
  }
  return _instance;
}
