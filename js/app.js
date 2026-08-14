// ----- Fingering table for Bb trumpet (written pitch), by MIDI number -----
const FING = {
  54:[1,2,3],55:[1,3],56:[2,3],57:[1,2],58:[1],59:[2],
  60:[],61:[1,2,3],62:[1,3],63:[2,3],64:[1,2],65:[1],66:[2],
  67:[],68:[2,3],69:[1,2],70:[1],71:[2],
  72:[],73:[1,2],74:[1],75:[2],76:[],77:[1],78:[2],
  79:[],80:[2,3],81:[1,2],82:[1],83:[2],84:[]
};

const KEYS = ["C","G","D","A","E","B","F","Bb","Eb","Ab","Db","F#"];
const PC = {C:0,"C#":1,Db:1,D:2,"D#":3,Eb:3,E:4,F:5,"F#":6,Gb:6,G:7,"G#":8,Ab:8,A:9,"A#":10,Bb:10,B:11,Cb:11,"E#":5,"B#":0,Fb:4};
const LETTERS = ["C","D","E","F","G","A","B"];
const LETTER_PC = {C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const MAJOR = [0,2,4,5,7,9,11,12];
const MINOR = [0,2,3,5,7,8,10,12];

let state = { key:"C", mode:"major", idx:0, sound:false, bpm:42 };
let scale = [];
let audioCtx = null;
let playTimer = null;

const TEMPOS = [
  {name:"Crawl",     bpm:30},
  {name:"Very Slow", bpm:36},
  {name:"Slow",      bpm:42},
  {name:"Easy",      bpm:50},
  {name:"Walking",   bpm:60}
];

function spellScale(tonic, mode){
  const ints = mode==="major" ? MAJOR : MINOR;
  const tonicLetter = tonic[0];
  const tonicPc = PC[tonic];
  // pick tonic octave: MIDI in [55,66]
  let tonicMidi = 55 + ((tonicPc - 55 % 12 + 24) % 12);
  // simpler: find midi in range 55..66 with this pitch class
  for(let m=55;m<=66;m++){ if(m%12===tonicPc%12){ tonicMidi=m; break; } }
  // Keep upper-register G and A (including their accidentals) in octave 4.
  if(tonicMidi >= 55 && tonicMidi <= 58) tonicMidi += 12;
  const li = LETTERS.indexOf(tonicLetter);
  const notes = [];
  for(let i=0;i<8;i++){
    const letter = LETTERS[(li+i)%7];
    const midi = tonicMidi + ints[i];
    const natural = LETTER_PC[letter];
    let diff = (midi%12) - natural;
    if(diff>6) diff-=12;
    if(diff<-6) diff+=12;
    const acc = diff===0 ? "" : diff===1 ? "♯" : diff===-1 ? "♭" : diff===2 ? "𝄪" : "𝄫";
    notes.push({ name:letter, acc, midi, octave:Math.floor(midi / 12) - 1 });
  }
  return notes;
}

function fingLabel(f){
  if(f.length===0) return "Open";
  return f.join(" – ");
}
function fingShort(f){
  return f.length===0 ? "open" : f.join("-");
}

function render(){
  const n = scale[state.idx];
  const f = FING[n.midi] || [];
  document.getElementById("scaleLabel").textContent =
    state.key + " " + (state.mode==="major" ? "Major" : "Natural Minor");
  document.getElementById("noteName").innerHTML =
    n.name + (n.acc ? "<sup>"+n.acc+"</sup>" : "")
    + '<span class="note-octave">'+n.octave+'</span>';
  document.getElementById("fingText").textContent = fingLabel(f);
  [1,2,3].forEach(v=>{
    document.getElementById("v"+v).classList.toggle("pressed", f.includes(v));
  });
  // strip
  document.querySelectorAll(".step").forEach((el,i)=>{
    el.classList.toggle("current", i===state.idx);
  });
  // chart cards
  document.querySelectorAll(".card").forEach((el,i)=>{
    el.classList.toggle("current", i===state.idx);
  });
}

function buildStrip(){
  const strip = document.getElementById("strip");
  strip.innerHTML = "";
  scale.forEach((n,i)=>{
    const f = FING[n.midi] || [];
    const el = document.createElement("button");
    el.className = "step";
    el.innerHTML = '<div class="step-note">'+n.name+(n.acc||"")
                 + '<span class="step-octave">'+n.octave+'</span></div>'
                 + '<div class="step-fing">'+fingShort(f)+'</div>';
    el.addEventListener("click", ()=>{ state.idx=i; render(); playNote(); });
    strip.appendChild(el);
  });
}

const DEGREES = ["Root","2nd","3rd","4th","5th","6th","7th","Octave"];

function buildChart(){
  const chart = document.getElementById("chart");
  chart.innerHTML = "";
  scale.forEach((n,i)=>{
    const f = FING[n.midi] || [];
    const card = document.createElement("button");
    card.className = "card";
    let valves = '<div class="mini-valves">';
    [1,2,3].forEach(v=>{
      valves += '<div class="mini-valve'+(f.includes(v)?' on':'')+'">'+v+'</div>';
    });
    valves += '</div>';
    card.innerHTML =
      '<div class="card-degree">'+DEGREES[i]+'</div>'
      + '<div class="card-note">'+n.name+(n.acc?'<sup>'+n.acc+'</sup>':'')
      + '<span class="card-octave">'+n.octave+'</span></div>'
      + valves
      + '<div class="card-fing">'+fingLabel(f)+'</div>';
    card.addEventListener("click", ()=>{ state.idx=i; render(); playNote(); });
    chart.appendChild(card);
  });
}

function rebuild(){
  stopPlayback();
  scale = spellScale(state.key, state.mode);
  state.idx = 0;
  buildStrip();
  buildChart();
  render();
}

// ----- Tempo buttons -----
const tempoRow = document.getElementById("tempoRow");
TEMPOS.forEach(t=>{
  const b = document.createElement("button");
  b.className = "tempo-btn" + (t.bpm===state.bpm ? " active" : "");
  b.innerHTML = '<span class="t-name">'+t.name+'</span><span class="t-bpm">'+t.bpm+' bpm</span>';
  b.addEventListener("click", ()=>{
    state.bpm = t.bpm;
    document.querySelectorAll(".tempo-btn").forEach(x=>x.classList.remove("active"));
    b.classList.add("active");
    if(playTimer) startPlayback(); // restart at new speed
  });
  tempoRow.appendChild(b);
});

function playNote(force, durSec){
  if(!state.sound && !force) return;
  if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)();
  if(audioCtx.state==="suspended") audioCtx.resume();
  const n = scale[state.idx];
  // sound concert pitch of written note minus 2 semitones (Bb transposition)
  const freq = 440 * Math.pow(2, (n.midi - 2 - 69)/12);
  const t = audioCtx.currentTime;
  const dur = durSec || 0.55;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "sawtooth";
  osc.frequency.value = freq;
  const lp = audioCtx.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = freq*4;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.22, t+0.03);
  gain.gain.setValueAtTime(0.22, t+Math.max(0.03, dur-0.15));
  gain.gain.exponentialRampToValueAtTime(0.0001, t+dur);
  osc.connect(lp); lp.connect(gain); gain.connect(audioCtx.destination);
  osc.start(t); osc.stop(t+dur+0.05);
}

// ----- Scale playback -----
const playBtn = document.getElementById("playBtn");

function stopPlayback(){
  if(playTimer){ clearInterval(playTimer); playTimer=null; }
  playBtn.classList.remove("playing");
  playBtn.innerHTML = "&#9654; Play Scale";
}

function startPlayback(){
  stopPlayback();
  const beatMs = 60000 / state.bpm;
  // up then down: 0..7 then 6..0
  const seq = [];
  for(let i=0;i<scale.length;i++) seq.push(i);
  for(let i=scale.length-2;i>=0;i--) seq.push(i);
  let pos = 0;
  state.idx = seq[0];
  render();
  playNote(true, beatMs/1000 * 0.9);
  playBtn.classList.add("playing");
  playBtn.innerHTML = "&#9632; Stop";
  playTimer = setInterval(()=>{
    pos++;
    if(pos >= seq.length){ stopPlayback(); return; }
    state.idx = seq[pos];
    render();
    playNote(true, beatMs/1000 * 0.9);
  }, beatMs);
}

playBtn.addEventListener("click", ()=>{
  if(playTimer) stopPlayback(); else startPlayback();
});

function next(){ state.idx = (state.idx+1) % scale.length; render(); playNote(); }
function prev(){ state.idx = (state.idx-1+scale.length) % scale.length; render(); playNote(); }

// ----- UI wiring -----
const keysDiv = document.getElementById("keys");
KEYS.forEach(k=>{
  const b = document.createElement("button");
  b.className = "key-btn" + (k===state.key ? " active" : "");
  b.textContent = k.replace("b","♭").replace("#","♯");
  b.addEventListener("click", ()=>{
    state.key = k;
    document.querySelectorAll(".key-btn").forEach(x=>x.classList.remove("active"));
    b.classList.add("active");
    rebuild();
  });
  keysDiv.appendChild(b);
});

document.querySelectorAll(".mode-btn").forEach(b=>{
  b.addEventListener("click", ()=>{
    state.mode = b.dataset.mode;
    document.querySelectorAll(".mode-btn").forEach(x=>x.classList.remove("active"));
    b.classList.add("active");
    rebuild();
  });
});

document.querySelectorAll(".view-btn").forEach(b=>{
  b.addEventListener("click", ()=>{
    document.querySelectorAll(".view-btn").forEach(x=>x.classList.remove("active"));
    b.classList.add("active");
    document.body.classList.toggle("chart-mode", b.dataset.view==="chart");
  });
});

document.getElementById("stage").addEventListener("click", next);
document.getElementById("nextBtn").addEventListener("click", next);
document.getElementById("prevBtn").addEventListener("click", prev);

const soundBtn = document.getElementById("soundBtn");
soundBtn.addEventListener("click", ()=>{
  state.sound = !state.sound;
  soundBtn.textContent = state.sound ? "Sound on" : "Sound off";
  soundBtn.classList.toggle("on", state.sound);
  if(state.sound) playNote();
});

document.addEventListener("keydown", e=>{
  if(e.key==="ArrowRight" || e.key===" ") { e.preventDefault(); next(); }
  if(e.key==="ArrowLeft") { e.preventDefault(); prev(); }
});

rebuild();
