import { NextResponse } from "next/server";

type Sentiment = "positive" | "neutral" | "negative";
type Language = "Somali" | "English";

const SOMALI_MARKERS = new Set([
  "aad","adiga","ahaan","ahay","ayaan","ayaa","ayuu","ayaa","iyo","in","inaan","kama","kana","laakiin","ma","maya","markii","maanta","mid","oo","si","soo","ugu","uu","waan","waxaan","waxay","waxa","wuu","waa","waxba","yahay","yihiin","adeeg","adeegga","adeeggu","shaqaalaha","dalabka","dalabku","helin","jirin","yimid",
]);

const POSITIVE_STEMS = [
  "wanaag","fiican","farax","jecel","mahadsan","qurux","degdeg","fudud","raalli","aamin","nadiif","faa'iido","caawin","caawiy","xirfad","hufan","guul","tayo","macaan","cajiib","quman","sax","farxad","kalsooni","daryeel","horumar","excellent","great","good","love","helpful","fast","happy","amazing","perfect","easy","clean","professional","satisfied","recommend","reliable","beautiful",
];
const NEGATIVE_STEMS = [
  "xun","xuma","liita","daah","dhib","jabay","jab","caro","qald","khalad","qaali","gaabis","wareer","murugo","niyad","cabasho","dayac","khasaar","been","xadgudub","halis","wasakh","diid","sug","maqan","lumin","xanuun","nacayb","fashil","slow","late","bad","poor","broken","hate","terrible","problem","awful","worst","disappoint","rude","confusing","expensive","missing","failed","failure","angry","unhappy","useless","bug","error",
];
const NEGATORS = new Set(["ma","aan","kama","kuma","lama","lagama","uma","maba","maya","not","never","no","without","didn't","isn't","wasn't","can't","cannot","won't"]);
const INTENSIFIERS = new Set(["aad","si","runtii","gabi ahaan","ba'an","very","really","extremely","absolutely"]);
const NEGATIVE_PHRASES = [
  "kama helin","ma helin","ma jiro","ma jirin","ma aha","ma ahayn","ma wanaagsaneyn","ma wanaagsaneeyn","ma fiicna","ma fiicneyn","waxba kama","iima shaqeyn","uma qalmo","laguma kalsoonaan karo","aan caawimaad helin","jawaab ma helin","not good","not helpful","did not help","never arrived","no response","does not work","didn't work","was not good",
];
const POSITIVE_PHRASES = [
  "aad u wanaagsan","aad u fiican","si fiican","waan ku faraxsanahay","aad baan u jeclahay","si wanaagsan","waan ku qanacsanahay","highly recommend","very good","very helpful","works perfectly","great service","very satisfied",
];
const NEUTRAL_MARKERS = ["maanta","shalay","berri","saac","tirada","wuxuu yimid","waxaa la keenay","today","yesterday","tomorrow","at noon","contains","arrived at"];

const TOPICS: Array<[string,string[]]> = [
  ["Customer service",["adeeg","shaqaale","caawi","jawaab","support","service","staff","response"]],
  ["Delivery",["dalab","keen","yimid","daah","delivery","order","shipping","arrived"]],
  ["Product quality",["shey","alaab","tayo","jabay","product","quality","broken"]],
  ["Price & value",["qiime","qaali","jaban","lacag","price","expensive","cheap","value"]],
  ["App experience",["app","system","website","bog","bug","error","shaqeyn","login"]],
  ["Food & hospitality",["cunto","maqaaxi","dhadhan","hotel","food","restaurant","taste"]],
];

function normalize(input:string){
  return input.toLowerCase().normalize("NFKD").replace(/[’‘]/g,"'").replace(/[^\p{L}\p{N}'\s-]/gu," ").replace(/\s+/g," ").trim();
}
function foldSpelling(token:string){
  return token.replace(/aa+/g,"a").replace(/ee+/g,"e").replace(/ii+/g,"i").replace(/oo+/g,"o").replace(/uu+/g,"u").replace(/dh/g,"d").replace(/x/g,"h");
}
function editDistance(a:string,b:string){
  const row=Array.from({length:b.length+1},(_,index)=>index);
  for(let i=1;i<=a.length;i++){let previous=row[0];row[0]=i;for(let j=1;j<=b.length;j++){const saved=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,previous+(a[i-1]===b[j-1]?0:1));previous=saved;}}
  return row[b.length];
}
function negativeBase(token:string){
  const folded=foldSpelling(token);
  const endings=["eyn","ayn","en"];
  const ending=endings.find(item=>folded.endsWith(item));
  if(!ending||folded.length-ending.length<4)return null;
  return folded.slice(0,-ending.length);
}
function matchesKnownStem(candidate:string,stems:string[]){
  return stems.some(stem=>{const folded=foldSpelling(stem);return candidate===folded||candidate.startsWith(folded)||folded.startsWith(candidate)||editDistance(candidate,folded)<=1;});
}
function isNegativePositiveForm(token:string){
  const base=negativeBase(token);
  return base!==null&&matchesKnownStem(base,POSITIVE_STEMS);
}
function hasStem(token:string, stem:string){
  const foldedToken=foldSpelling(token);const foldedStem=foldSpelling(stem);
  if(foldedStem.length<=3)return foldedToken===foldedStem;
  return foldedToken===foldedStem||foldedToken.startsWith(foldedStem)||editDistance(foldedToken,foldedStem)<=1;
}
function detectLanguage(words:string[], text:string):Language{
  const somaliHits=words.filter(word=>SOMALI_MARKERS.has(word)).length;
  const somaliPatterns=/(?:^|\s)(?:wuu|way|waxaan|ayaan|kama|lagu|inuu|ayay|ayaa|aad u|ma)(?:\s|$)/.test(text)?2:0;
  const somaliMorphology=words.some(word=>isNegativePositiveForm(word)||["wanaag","fiican","xun","caawin","daah","jabay"].some(stem=>hasStem(word,stem)))?2:0;
  return somaliHits+somaliPatterns+somaliMorphology>=2?"Somali":"English";
}

function localAnalysis(input:string){
  const text=normalize(input); const words=text.split(" ");
  let positiveScore=0; let negativeScore=0; const positiveSignals:string[]=[]; const negativeSignals:string[]=[];

  for(const phrase of NEGATIVE_PHRASES){if(text.includes(phrase)){negativeScore+=3;negativeSignals.push(phrase);}}
  for(const phrase of POSITIVE_PHRASES){if(text.includes(phrase)&&!NEGATIVE_PHRASES.some(negative=>negative.includes(phrase)&&text.includes(negative))){positiveScore+=2.5;positiveSignals.push(phrase);}}

  words.forEach((token,index)=>{
    const nearby=words.slice(Math.max(0,index-7),index);
    const negativeForm=isNegativePositiveForm(token);
    const scopedAan=nearby.includes("aan")&&negativeBase(token)!==null;
    const negated=nearby.some(word=>NEGATORS.has(word))||negativeForm||scopedAan||/la'aan$/.test(token);
    const intensified=nearby.some(word=>INTENSIFIERS.has(word));
    const weight=intensified?1.5:1;
    const positiveStem=POSITIVE_STEMS.find(stem=>hasStem(token,stem));
    const negativeStem=NEGATIVE_STEMS.find(stem=>hasStem(token,stem));
    if(positiveStem){
      if(negated){negativeScore+=2*weight;negativeSignals.push(nearby.concat(token).slice(-3).join(" "));}
      else {positiveScore+=weight;positiveSignals.push(token);}
    }
    if(negativeStem&&!negativeForm){
      if(negated&&NEGATORS.has(nearby.at(-1)??"")){positiveScore+=.7;positiveSignals.push(nearby.concat(token).slice(-2).join(" "));}
      else {negativeScore+=weight;negativeSignals.push(token);}
    }
  });

  const neutralEvidence=NEUTRAL_MARKERS.filter(marker=>text.includes(marker)).length;
  let sentiment:Sentiment="neutral";
  if(negativeScore-positiveScore>=.75)sentiment="negative";
  else if(positiveScore-negativeScore>=.75)sentiment="positive";
  const dominant=Math.max(positiveScore,negativeScore);
  const gap=Math.abs(positiveScore-negativeScore);
  const confidence=sentiment==="neutral"?Math.min(82,58+neutralEvidence*7):Math.min(97,68+Math.round(gap*7)+Math.round(dominant*2));
  const language=detectLanguage(words,text);
  const topic=TOPICS.find(([,keys])=>keys.some(key=>text.includes(key)))?.[0]??"General feedback";
  const rawSignals=sentiment==="negative"?negativeSignals:sentiment==="positive"?positiveSignals:[...positiveSignals,...negativeSignals];
  const signals=[...new Set(rawSignals.filter(Boolean))].slice(0,4);
  const explanation=language==="Somali"
    ? sentiment==="negative"?`Jumladda waxaa ku jira diidmo iyo dareen taban${signals.length?`, gaar ahaan “${signals.join("” iyo “")}”`:""}. Erayada ku jira qaabka “ma/kama …” looma tirin wanaag.`:sentiment==="positive"?`Jumladda waxaa ku badan calaamado wanaagsan${signals.length?`, gaar ahaan “${signals.join("” iyo “")}”`:""}.`:`Jumladda badankeed waa xog ama dareen isku dheellitiran; calaamad xooggan oo togan ama taban lama helin.`
    : sentiment==="negative"?`Negation and negative wording outweigh any positive-looking word fragments${signals.length?`, especially “${signals.join("” and “")}”`:""}.`:sentiment==="positive"?`Positive language is dominant${signals.length?`, especially “${signals.join("” and “")}”`:""}.`:`The text is mainly factual or emotionally balanced.`;
  return {sentiment,confidence,language,topic,explanation,signals:signals.length?signals:["balanced wording"],mode:"demo" as const};
}

async function aiAnalysis(text:string,key:string){
  const response=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify({model:"gpt-4.1-mini",input:`You are a Somali-English sentiment specialist. Analyze grammatical negation, morphology, irony when evident, and the full clause—not substrings. For Somali, "ma/kama ... helin", "ma wanaagsaneyn/wanaagsaneeyn", and similar constructions are negative. Return only JSON with sentiment (positive|neutral|negative), confidence (integer 0-100), language (Somali|English), topic (short phrase), explanation (one concise sentence in the detected language), and signals (up to 4 exact short phrases from the input). Text: ${JSON.stringify(text)}`})});
  if(!response.ok)throw new Error("AI provider unavailable");
  const body=await response.json() as {output_text?:string;output?:Array<{content?:Array<{text?:string}>}>};
  const raw=body.output_text??body.output?.flatMap(item=>item.content??[]).map(item=>item.text??"").join("")??"";
  const parsed=JSON.parse(raw.replace(/^```json\s*|\s*```$/g,"")); return {...parsed,mode:"ai" as const};
}

export async function POST(request:Request){
  try{const body=await request.json() as {text?:unknown};
    if(typeof body.text!=="string"||body.text.trim().length<8)return NextResponse.json({error:"Enter at least 8 characters."},{status:400});
    if(body.text.length>1000)return NextResponse.json({error:"Text must be 1,000 characters or fewer."},{status:400});
    const key=process.env.OPENAI_API_KEY;if(key){try{return NextResponse.json(await aiAnalysis(body.text.trim(),key));}catch{/* use tested local engine */}}
    return NextResponse.json(localAnalysis(body.text.trim()));
  }catch{return NextResponse.json({error:"Invalid request."},{status:400});}
}
