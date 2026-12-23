const $=id=>document.getElementById(id);
let point={name:"Três Marias, Minas Gerais",lat:-18.205,lon:-45.255}, forecast=null;
const fmt=(v,d=0)=>v==null?"—":Number(v).toFixed(d);
async function searchPlace(){
 const q=$("place").value.trim();if(!q)return;
 $("placeStatus").textContent="Pesquisando local…";
 try{
  const u=`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=pt&format=json`;
  const r=await fetch(u);const j=await r.json();
  if(!j.results?.length)throw Error("Local não encontrado. Tente cidade, rio ou represa próxima.");
  const p=j.results[0];point={name:[p.name,p.admin1,p.country].filter(Boolean).join(", "),lat:p.latitude,lon:p.longitude};
  $("place").value=point.name;await loadWeather();
 }catch(e){$("placeStatus").textContent=e.message}
}
async function locate(){
 if(!navigator.geolocation){$("placeStatus").textContent="GPS não disponível neste navegador.";return}
 $("placeStatus").textContent="Obtendo sua localização…";
 navigator.geolocation.getCurrentPosition(async pos=>{
 point={name:"Minha localização",lat:pos.coords.latitude,lon:pos.coords.longitude};
 $("place").value=point.name;await loadWeather();
 },()=>{$("placeStatus").textContent="Permita o acesso à localização nas configurações do Safari."},{enableHighAccuracy:true,timeout:12000});
}
async function loadWeather(){
 $("placeStatus").textContent=`Consultando previsão para ${point.name}`;
 $("coords").textContent=`${point.lat.toFixed(4)}, ${point.lon.toFixed(4)}`;
 try{
 const hourly="temperature_2m,relative_humidity_2m,precipitation_probability,wind_speed_10m,surface_pressure,pressure_msl,cloud_cover";
 const url=`https://api.open-meteo.com/v1/forecast?latitude=${point.lat}&longitude=${point.lon}&hourly=${hourly}&forecast_days=3&timezone=auto`;
 const res=await fetch(url);if(!res.ok)throw Error("Falha ao consultar meteorologia.");forecast=await res.json();
 $("placeStatus").textContent=`Previsão atualizada para ${point.name}`;
 render();
 }catch(e){$("placeStatus").textContent=e.message}
}
function render(){
 const h=forecast.hourly, now=new Date(), times=h.time.map(t=>new Date(t));
 let idx=times.findIndex(t=>t>=now);if(idx<0)idx=0;
 const get=(key,i=idx)=>h[key]?.[i]??null;
 const p=get("surface_pressure")??get("pressure_msl");
 $("pressure").textContent=fmt(p,1);$("wind").textContent=fmt(get("wind_speed_10m"));
 $("temp").textContent=fmt(get("temperature_2m"));$("rain").textContent=fmt(get("precipitation_probability"));
 $("humidity").textContent=fmt(get("relative_humidity_2m"));$("cloud").textContent=fmt(get("cloud_cover"));
 const wind=get("wind_speed_10m"),rain=get("precipitation_probability"),temp=get("temperature_2m"),cloud=get("cloud_cover");
 let score=50,notes=[];
 if(wind!=null){if(wind<=12){score+=8;notes.push("Vento fraco pode facilitar o controle da isca.");}else if(wind>=28){score-=10;notes.push("Vento forte pode dificultar a pescaria.");}}
 if(rain!=null){if(rain>=20&&rain<=60){score+=5;notes.push("Possibilidade moderada de chuva: observe mudanças no tempo.");}else if(rain>=80){score-=5;notes.push("Chance alta de chuva; acompanhe alertas e segurança.");}}
 if(temp!=null&&temp>=20&&temp<=29){score+=5;notes.push("Temperatura do ar em faixa amena.");}
 if(cloud!=null&&cloud>=20&&cloud<=75){score+=3;notes.push("Nebulosidade moderada pode reduzir a incidência direta de luz.");}
 score=Math.max(10,Math.min(95,score));
 const verdict=score>=70?"Condições promissoras":score>=50?"Condições intermediárias":"Condições pouco favoráveis";
 $("score").innerHTML=`${score}<small>/100</small>`;$("verdict").textContent=verdict;$("meterFill").style.width=score+"%";
 $("summary").textContent="Estimativa ambiental experimental para o ponto escolhido.";
 const species=$("species").value;
 $("advice").innerHTML=`<b>${species}:</b> ${speciesAdvice(species)}<br><br>${notes.join(" ")||"Aguardando mais variáveis."} A pressão deve ser avaliada pela tendência, não por um valor isolado.`;
 $("aiText").textContent=`Para ${species} em ${point.name}: ${verdict.toLowerCase()}. O índice atual é ${score}/100 e considera variáveis meteorológicas disponíveis. Ainda não é uma IA generativa nem uma previsão garantida de atividade ou captura.`;
 $("hourly").innerHTML="";
 for(let i=idx;i<Math.min(idx+24,h.time.length);i+=3){
 const d=new Date(h.time[i]);const label=d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});
 $("hourly").insertAdjacentHTML("beforeend",`<div class="hour"><span>${label}</span><b>${fmt(h.temperature_2m?.[i])}°</b><span>Vento ${fmt(h.wind_speed_10m?.[i])}</span><span>Chuva ${fmt(h.precipitation_probability?.[i])}%</span></div>`);
 }
 const vals=(h.surface_pressure||h.pressure_msl||[]).slice(idx,idx+12).filter(Number.isFinite);
 const min=Math.min(...vals),max=Math.max(...vals);
 $("pressureTrend").innerHTML=vals.map(v=>`<div class="bar" title="${v.toFixed(1)} hPa" style="height:${18+(v-min)/(max-min||1)*58}px"></div>`).join("");
 const delta=vals.length>1?vals.at(-1)-vals[0]:0;
 $("pressureChange").textContent=vals.length>1?`Variação prevista no período: ${delta>0?"+":""}${delta.toFixed(1)} hPa (${delta>0?"subindo":delta<0?"caindo":"estável"}).`:"Sem dados suficientes para tendência.";
}
function speciesAdvice(s){
 const map={
 "Tucunaré":"observe períodos de menor luminosidade, estruturas, temperatura da água e atividade de forrageamento. O clima sozinho não determina a ação.",
 "Traíra":"procure vegetação, margens abrigadas e estruturas; vento e chuva podem alterar a apresentação da isca.",
 "Dourado":"considere correnteza, oxigenação, nível do rio e regras locais; segurança e condições do curso d'água são fundamentais.",
 "Tilápia":"temperatura da água, alimentação e profundidade costumam ser relevantes; a temperatura do ar é apenas uma aproximação.",
 "Pacu":"avalie alimentação natural, nível da água e características do ambiente, além do clima.",
 "Piapara":"correnteza, nível do rio e disponibilidade de alimento são fatores importantes.",
 "Curimbatá":"considere correnteza, turbidez e condições do rio; previsão do tempo é apenas parte da análise.",
 "Black bass":"observe temperatura da água, luminosidade, vento e estruturas submersas.",
 "Outra espécie de água doce":"selecione espécie e ambiente com atenção à temperatura da água, nível, correnteza e comportamento local."
 };return map[s]||map["Outra espécie de água doce"];
}
$("search").addEventListener("click",searchPlace);$("place").addEventListener("keydown",e=>{if(e.key==="Enter")searchPlace()});
$("locate").addEventListener("click",locate);$("refresh").addEventListener("click",loadWeather);$("species").addEventListener("change",()=>{if(forecast)render()});
loadWeather();
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
