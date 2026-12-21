/* Local, approximate food lookup. No AI or external nutrition API required.
   Typical per-100g (or per-100ml for milk) reference values; actual foods vary.
   USDA FoodData Central: https://fdc.nal.usda.gov/
   Indian dishes, food portions and recipes are rough approximations. */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.MacroNutrition=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  // [name, kcal / 100g, protein g / 100g, typical serving g, aliases, cup grams (optional)]
  const FOODS=[
    ["Raw boneless chicken breast",120,22.5,150,["raw boneless skinless chicken breast","raw boneless chicken breast","raw chicken breast","raw boneless chicken","raw chicken","uncooked chicken"]],
    ["Cooked chicken breast",165,31,150,["cooked boneless chicken breast","cooked chicken breast","grilled chicken breast","air fried chicken","air-fried chicken","grilled chicken","cooked chicken","chicken breast","chicken"]],
    ["Raw chicken thigh",144,18.6,150,["raw chicken thigh"]],
    ["Cooked chicken thigh",209,26,150,["cooked chicken thigh","chicken thigh"]],
    ["Chicken curry",150,14,150,["chicken curry","chicken masala"]],
    ["Cooked white rice",130,2.7,150,["cooked white rice","cooked basmati rice","boiled rice","cooked rice","steamed rice","basmati rice","white rice","rice","chawal"],158],
    ["Dry rice",365,7.1,80,["raw basmati rice","uncooked rice","raw rice","dry rice"],185],
    ["Dry oats",379,13.2,50,["rolled oats","dry oats","plain oats","oats","oatmeal"],81],
    ["Cooked oatmeal",71,2.5,234,["cooked oats","cooked oatmeal","oats porridge"],234],
    ["Whole milk",61,3.2,250,["whole milk","full fat milk","full-fat milk","milk","doodh"],240],
    ["Toned milk",47,3.1,250,["toned milk","low fat milk","low-fat milk"],240],
    ["Skimmed milk",34,3.4,250,["skimmed milk","skim milk"],240],
    ["Plain dahi",61,3.5,100,["plain yoghurt","plain yogurt","plain dahi","plain curd","unsweetened yogurt","yoghurt","yogurt","dahi","curd"],245],
    ["Greek yogurt",73,9.9,100,["plain greek yogurt","greek yogurt","greek yoghurt"],245],
    ["Whole egg",143,12.6,50,["boiled eggs","boiled egg","whole eggs","whole egg","eggs","egg","ande","anda"]],
    ["Egg white",52,10.9,33,["egg whites","egg white"]],
    ["Omelette",154,10.6,100,["omelettes","omelette","omelet"]],
    ["Bread",265,9,28,["whole wheat bread","whole-wheat bread","atta bread","brown bread","white bread","bread","toast"]],
    ["Banana",89,1.1,118,["bananas","banana","kela"]],
    ["Apple",52,0.3,182,["apples","apple"]],
    ["Orange",47,0.9,131,["oranges","orange"]],
    ["Papaya",43,0.5,145,["papaya"]],
    ["Mango",60,0.8,165,["mangoes","mangos","mango"]],
    ["Paneer",265,18,100,["paneer"]],
    ["Firm tofu",144,17.3,100,["firm tofu","tofu"]],
    ["Cooked lentils",116,9,150,["cooked lentils","cooked dal","cooked daal","lentils","daal","dal"],198],
    ["Cooked chickpeas",164,8.9,150,["cooked chickpeas","chickpeas","chole","chana"],164],
    ["Cooked kidney beans",127,8.7,150,["kidney beans","rajma"],177],
    ["Roti",297,9,40,["chapatis","chapati","rotis","roti","phulkas","phulka"]],
    ["Plain paratha",297,6,80,["plain paratha","parathas","paratha"]],
    ["Boiled potato",87,1.9,150,["boiled potatoes","boiled potato","potatoes","potato","aloo"]],
    ["Sweet potato",86,1.6,130,["sweet potatoes","sweet potato"]],
    ["Cooking oil",884,0,5,["mustard oil","olive oil","cooking oil","vegetable oil","sunflower oil","oil","tel"]],
    ["Ghee",900,0,5,["ghee"]],
    ["Butter",717,0.9,5,["butter"]],
    ["Sugar",387,0,5,["sugar","cheeni"]],
    ["Whey protein powder",400,75,30,["whey protein powder","protein powder","whey protein","whey"]],
    ["Green peas",84,5.4,100,["green peas","peas","matar"]],
    ["Carrot",41,0.9,100,["carrots","carrot","gajar"]],
    ["Cucumber",15,0.7,100,["cucumbers","cucumber","kheera"]],
    ["Onion",40,1.1,100,["onions","onion","pyaz"]],
    ["Tomato",18,0.9,100,["tomatoes","tomato"]],
    ["White fish",120,23,150,["white fish","fish"]],
    ["Almonds",579,21.2,28,["almonds","almond"]],
    ["Peanuts",567,25.8,28,["peanuts","peanut"]],
    ["Cooked pasta",158,5.8,150,["cooked pasta","pasta"],140],
    ["Cooked noodles",138,4.5,150,["cooked noodles","noodles"]],
    ["Tea with milk and sugar",40,1.2,150,["milk tea","chai","tea"]],
    ["Coffee with milk",35,1.5,150,["milk coffee","coffee"]],
    ["Plain dosa",168,3.9,120,["plain dosa","dosa"]],
    ["Idli",146,4.5,40,["idlis","idli"]],
    ["Poha",130,2.5,150,["poha"]],
    ["Upma",130,3,150,["upma"]],
    ["Peanut butter",588,25,16,["peanut butter"]],
    ["Jam",278,0.4,20,["jam"]],
    ["Chocolate",546,4.9,25,["chocolate"]]
  ];
  const STARTERS=[
    {id:"starter-oats",name:"Oats, milk & banana",cal:485,pro:17.2,category:"Breakfast",photo:"oats",notes:"60 g dry oats, 250 ml whole milk, 1 medium banana. Approximate."},
    {id:"starter-eggs",name:"Eggs & toast",cal:363,pro:23.9,category:"Breakfast",photo:"eggs",notes:"3 large eggs and 2 slices bread. Added oil/butter not included."},
    {id:"starter-chicken",name:"Chicken, rice & dahi",cal:621,pro:65.2,category:"Dinner",photo:"chicken",notes:"250 g raw boneless skinless chicken breast, 200 g cooked rice, 100 g plain dahi. Added oil not included."}
  ];
  const aliasMap=new Map();
  FOODS.forEach(f=>f[4].forEach(a=>aliasMap.set(a,f)));
  const escapeRegExp=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const pattern=[...aliasMap.keys()].sort((a,b)=>b.length-a.length).map(escapeRegExp).join("|");
  function findAll(text){return [...text.matchAll(new RegExp("\\b("+pattern+")\\b","gi"))].map(m=>({alias:m[0],index:m.index,end:m.index+m[0].length,food:aliasMap.get(m[0].toLowerCase())}));}
  const round=(n,d=0)=>Number(Number(n).toFixed(d));
  function normalize(text){
    return String(text).toLowerCase()
      .replace(/(\d)\s*(?:grams?|gms?|gm)\b/g,"$1g")
      .replace(/(\d)\s*(?:millilit(?:ers?|res?))\b/g,"$1ml")
      .replace(/(\d)\s*(?:kilograms?|kgs)\b/g,"$1kg")
      .replace(/\b(\d+)\s+(\d+)\/(\d+)\b/g,(_,w,n,d)=>String(Number(w)+Number(n)/Number(d)))
      .replace(/\b(\d+)\/(\d+)\b/g,(_,n,d)=>String(Number(n)/Number(d)))
      .replace(/\b(?:one and a half|1 and a half)\b/g,"1.5")
      .replace(/\bhalf\b/g,"0.5").replace(/\bone\b/g,"1").replace(/\btwo\b/g,"2")
      .replace(/\bthree\b/g,"3").replace(/\bfour\b/g,"4").replace(/\bfive\b/g,"5")
      .replace(/\bsix\b/g,"6").replace(/\b(i have eaten|i ate|i had|i am eating|ate|had|approximately|roughly|about|around)\b/g," ")
      .replace(/[\n\r]+/g,", ").replace(/[ \t]+/g," ").trim();
  }
  const units="kg|g|ml|litres?|liters?|l|cups?|katoris?|bowls?|slices?|pieces?|pcs|tablespoons?|tbsp|teaspoons?|tsp|scoops?|servings?";
  const amountRe=new RegExp("(\\d+(?:\\.\\d+)?)\\s*("+units+")?\\b","i");
  const stripAmount=new RegExp("(\\d+(?:\\.\\d+)?)\\s*("+units+")?\\b","gi");
  const beforeFoodAmount=new RegExp("(\\d+(?:\\.\\d+)?)\\s*("+units+")?\\s*(?:of\\s+)?(?:(?:small|medium|large|boneless|skinless)\\s+)*$","i");
  // Explicitly warn on missed ingredients rather than silently treating unknown food as zero.
  function estimateText(input){
    const recognized=[], unknown=[], notes=[];
    let chunks=normalize(input).split(/\s*(?:[,;]+|\+|\band\b|\bwith\b)\s*/).filter(Boolean);
    for(const initial of chunks){
      // Support voice entry without commas, e.g. "250g chicken 200g rice".
      const matches=findAll(initial);
      let pieces=[initial];
      if(matches.length>1){
        let cuts=[], previous=matches[0];
        for(let i=1;i<matches.length;i++){
          let part=initial.slice(previous.end,matches[i].index), quantity=beforeFoodAmount.exec(part);
          if(quantity)cuts.push(previous.end+quantity.index);
          previous=matches[i];
        }
        if(cuts.length===matches.length-1){
          pieces=[];let start=0;
          cuts.forEach(c=>{pieces.push(initial.slice(start,c));start=c});
          pieces.push(initial.slice(start));
        }
      }
      for(let clause of pieces){
        clause=clause.trim();
        const results=findAll(clause);
        if(results.length!==1){unknown.push(clause);continue;}
        const m=results[0], [name,kcal,protein,portion,,cup]=m.food;
        const before=clause.slice(0,m.index), after=clause.slice(m.end);
        const rest=before+" "+after;
        const quantities=[...rest.matchAll(stripAmount)];
        if(quantities.length>1){unknown.push(clause);continue;}
        const amount=amountRe.exec(rest);
        const n=amount?Number(amount[1]):1, u=(amount?.[2]||"").toLowerCase();
        if(!Number.isFinite(n)||n<=0){unknown.push(clause);continue;}
        let grams=portion,label="",assumed=false;
        const liquid=/milk|tea|coffee/i.test(name), oil=/oil/i.test(name);
        if(!amount){label="1 serving ("+portion+" g)";assumed=true;notes.push(name+": no amount provided; assumed "+portion+" g.")}
        else if(u==="g"){grams=n;label=n+" g"}
        else if(u==="kg"){grams=n*1000;label=n+" kg"}
        else if(u==="ml"||u==="l"||u.startsWith("litr")||u.startsWith("liter")){
          const ml=u==="ml"?n:n*1000;
          grams=oil?ml*.92:ml;label=ml+" ml";
          if(!liquid&&!oil){assumed=true;notes.push(name+": volume converted approximately as 1 ml ≈ 1 g.")}
        }else if(u.startsWith("tsp")||u.startsWith("teaspoon")){
          grams=n*(oil?4.5:/ghee|butter/i.test(name)?5:5);label=n+" tsp";
          if(!/oil|ghee|butter|sugar/i.test(name))notes.push(name+": assumed 5 g per teaspoon.");
        }else if(u.startsWith("tbsp")||u.startsWith("tablespoon")){
          grams=n*(oil||/ghee|butter/i.test(name)?14:15);label=n+" tbsp";
          if(!/oil|ghee|butter/i.test(name))notes.push(name+": assumed 15 g per tablespoon.");
        }else if(u.startsWith("cup")){
          grams=n*(cup||portion);label=n+" cup"+(n===1?"":"s");
          assumed=true;notes.push(name+": assumed "+(cup||portion)+" g per cup.");
        }else if(u.startsWith("katori")||u.startsWith("bowl")){
          grams=n*150;label=n+" bowl"+(n===1?"":"s");
          assumed=true;notes.push(name+": assumed 150 g per bowl.");
        }else{
          grams=n*portion;label=n+" × "+portion+" g";
          assumed=true;
          if(!/egg|bread|banana|apple|orange|roti|paratha|idli|dosa|whey/i.test(name))notes.push(name+": assumed "+portion+" g per serving.");
        }
        const leftover=rest.replace(stripAmount," ").replace(/\b(of|a|an|the|small|medium|large|regular|serving|servings|piece|pieces|slices?|some|boneless|skinless|plain)\b/gi," ").replace(/[.()\s-]+/g," ").trim();
        if(leftover)unknown.push(leftover+" (in "+clause+")");
        if(grams<=0||grams>100000||!Number.isFinite(grams)){unknown.push(clause);continue;}
        if(m.alias==="chicken"||m.alias==="chicken breast"){
          notes.push("Chicken assumed cooked, boneless and skinless. Specify raw chicken if weighed before cooking.");
        }
        if(["rice","basmati rice","white rice","chawal"].includes(m.alias))notes.push("Rice assumed cooked.");
        if(m.alias==="milk")notes.push("Milk assumed whole milk. Specify toned or skimmed milk if different.");
        if(/curry|paratha|dosa|poha|upma|omelette|idli|tea|coffee|paneer/i.test(name))notes.push(name+": recipe and preparation can significantly change nutrition.");
        if(name==="Whey protein powder")notes.push("Protein powder varies by brand. Use the product label for exact values.");
        recognized.push({name,label,grams,assumed,cal:grams*kcal/100,pro:grams*protein/100});
      }
    }
    const totals=recognized.reduce((a,b)=>({cal:a.cal+b.cal,pro:a.pro+b.pro}),{cal:0,pro:0});
    return {items:recognized,unknown:[...new Set(unknown)],notes:[...new Set(notes)],cal:round(totals.cal),pro:round(totals.pro,1)};
  }
  function mealPhoto(name){
    const s=String(name||"").toLowerCase();
    if(/chicken|murg/.test(s))return "chicken";
    if(/egg|omelet|omelette|anda/.test(s))return "eggs";
    if(/oats|oatmeal|porridge/.test(s))return "oats";
    return "generic";
  }
  return {FOODS,STARTERS,estimateText,mealPhoto,round};
});
