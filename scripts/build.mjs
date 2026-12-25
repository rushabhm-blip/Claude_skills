// Turns verified candidates into site/repos.json: one main topic per repo, best-starred first.
import fs from 'node:fs';
const D = new URL('../data/', import.meta.url);
const read = f => JSON.parse(fs.readFileSync(new URL(f, D)));
const cands = Object.values(read('candidates.json').repos), ver = read('verified.json');
const opt = f => fs.existsSync(new URL(f, D)) ? read(f) : {};
const fixedTopics = opt('topics.json'); // hand-set topics, for repos GitHub says little about
const images = opt('images.json'), lines = opt('oneliners.json'); // oneliners.json: hand-written English lines
const foreign = s => /[\u0400-\u04ff\u0600-\u06ff\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(s);
const skillDesc = opt('skilldesc.json');
const oneLine = r => lines[r.name] || shorten(r.desc) || shorten(skillDesc[r.name] || '');
function shorten(text) {
  let s = text.replace(/[\p{Extended_Pictographic}\ufe0f\u200d]/gu, '').replace(/https?:\S+/g, '').replace(/\s+/g, ' ').trim();
  const lead = s.split(/[\u0400-\u04ff\u0600-\u06ff\u0e00-\u0e7f\u3000-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef]/)[0].replace(/[^.!?]*$/, x => x.length > 60 ? x : '') .trim();
  if (foreign(s) && lead.split(' ').length > 4) s = lead;
  if (foreign(s)) s = s.split(/[|｜·。\/\n]|(?<=[\u3400-\u9fff])\s|\s[-—]\s/).map(x => x.trim()).filter(x => !foreign(x) && x.split(' ').length > 3).sort((a, b) => b.length - a.length)[0] || '';
  s = s.replace(/^[^\p{L}\p{N}"'“#]+/u, '').split(/(?<=[^.\d][.!?])\s+(?=[\p{Lu}\d])/u).reduce((a, x) => a.length < 28 ? (a + ' ' + x).trim() : a, '');
  const bare = s.replace(/^(an? |the |official |open[- ]source )*(claude( code)?|ai|agent|codex)?[ /&,]*(agent |code )?skills? ?(for (claude( code)?|codex|ai agents)[^:—–-]{0,40})?(: | [—–-] | that | which | to )/i, '');
  if (bare.length > 24) s = bare;
  if (s.length > 90) { const cut = [...s.slice(0, 90).matchAll(/ [—–-] |[;:(|]| · |, (?!and |or )| (?:with|using|so|through|while|that|via|by) /g)].map(m => m.index).filter(i => i > 40).pop(); s = cut ? s.slice(0, cut) : s.slice(0, 88).replace(/[\s,]+\S*$/, '') + '…'; }
  s = s.trim().replace(/[.,;:]$/, '');
  return s && s[0].toUpperCase() + s.slice(1);
}
const BLOCK = new Set(['Sekolah76/syadagentic', 'jiayuqi7813/crack-open-models-dgx-spark']); // removed by hand
const PER_TOPIC = 1500, MIN_STARS = 10;

// Order matters only for ties. Words match whole words; Chinese terms match anywhere.
export const TOPICS = [
  ['video', 'Video & animation', 'video videos remotion ffmpeg youtube shorts reels animation animated motion-design storyboard film cinematic subtitles hyperframes manim 视频 短剧 动画 剪辑'],
  ['design', 'UI/UX & design', 'ui ux ui-ux design designer design-system frontend figma tailwind css landing-page typography logo website web-design shadcn 设计'],
  ['image', 'Images, 3D & art', 'image images image-generation photo illustration art blender 3d comfyui midjourney svg comic threejs 图片 生图 插画'],
  ['architecture', 'Architecture & floor plans', 'floor-plan floor-plans floorplan floorplans house-plan house-plans house-design home-design bim ifc revit archicad sketchup aec aeco interior-design interior-designer building-design architectural-design architectural-drawings architectural-plans architectural-rendering architectural-visualization archviz landscape-architecture landscape-design urban-planning urban-design construction-industry construction-drawings civil-engineering structural-engineering autocad 户型 建筑 室内 装修 施工图 平面图'],
  ['cad', 'CAD & 3D printing', 'cad dxf dwg cadquery build123d openscad solidworks fusion-360 freecad onshape autocad 3d-printing 3d-print 3d-printable 3d-printer bambu mechanical-engineering mechanical-design parametric step-files gcode 机械'],
  ['audio', 'Make music & audio', 'audio music tts text-to-speech voiceover voice-over voice-cloning voice-generation song songs songwriting lyrics suno elevenlabs sound-effects sfx soundtrack midi ableton daw composer synth music-production ai-music sound-design soundscape 音乐 配音 作曲'],
  ['transcribe', 'Podcasts & transcription', 'podcast podcasts transcription transcribe transcribes transcript transcripts transcriber whisper whisperx dictation speech-to-text stt meeting-notes granola 语音 播客 转录'],
  ['marketing', 'Marketing & SEO', 'marketing seo geo ads advertising growth copywriting cro social-media linkedin twitter instagram tiktok xiaohongshu content-marketing 小红书 营销 公众号'],
  ['writing', 'Writing & translation', 'writing writer humanizer humanize prose novel blog translation translate storytelling editing fiction ai-writing 写作 网文 翻译 去AI味'],
  ['docs', 'Slides & documents', 'slides slide presentation presentations powerpoint ppt pptx deck pdf docx word excel xlsx spreadsheet documents markdown diagram diagrams 幻灯片 文档'],
  ['data', 'Data & databases', 'data data-analysis data-science analytics database sql postgres postgresql visualization dashboard machine-learning ml pandas bigquery snowflake 数据'],
  ['research', 'Research & science', 'research academic paper papers scientific science literature arxiv citation bioinformatics biology chemistry deep-research thesis 论文 科研 研究'],
  ['finance', 'Finance & trading', 'finance financial trading trader stock stocks investing investment crypto accounting tax quant market-analysis fintech 投资 股票 金融'],
  ['business', 'Business & product', 'business startup founder product-management product-manager sales crm legal law contract hr recruiting ecommerce shopify consulting strategy job resume career interview 职业 电商'],
  ['productivity', 'Productivity & notes', 'productivity obsidian notion notes email calendar gmail second-brain knowledge-base knowledge-management pkm adhd todo personal-assistant slack 知识库'],
  ['learning', 'Learning & thinking', 'education learning teaching tutor study course teacher student thinking mental-models persona philosophy 学习 教育 思维 认知'],
  ['health', 'Health & lifestyle', 'health medical healthcare fitness clinical medicine nutrition travel cooking recipe wellness 医疗 健康'],
  ['security', 'Security', 'security pentest pentesting bug-bounty red-team vulnerability owasp ctf offensive-security cybersecurity hacking malware reverse-engineering 安全'],
  ['devops', 'DevOps & cloud', 'devops aws azure gcp kubernetes docker terraform cloud infrastructure ci-cd deployment cloudflare sre observability monitoring'],
  ['apps', 'Mobile & games', 'ios swift swiftui android kotlin flutter react-native mobile game games gamedev unity godot unreal app-store expo macos'],
  ['automation', 'Browser & automation', 'automation scraper scraping browser browser-automation playwright crawler n8n workflow-automation puppeteer web-scraping 自动化 爬虫'],
  ['agents', 'Agents & memory', 'memory context multi-agent orchestration orchestrator subagents swarm agent-memory context-engineering prompt prompt-engineering token tokens autonomous-agents harness 记忆'],
  ['coding', 'Coding & testing', 'code coding developer code-review testing tdd refactoring debugging git github react nextjs python rust golang java dotnet typescript laravel rails api architecture programming software-engineering codebase engineering 编程 代码'],
];
const re = TOPICS.map(([, , w]) => w.split(' ').map(k => /[^\x00-\x7f]/.test(k) ? new RegExp(k)
  : new RegExp(`(^|[^a-z0-9])${k.replace(/-/g, '[- ]')}([^a-z0-9]|$)`)));
// These words describe the platform, not the topic.
const strip = s => s.toLowerCase().replace(/claude[- ]?code|vs ?code|opencode|codex|agent[- ]skills?|github copilot/g, ' ');

function topics(r, v) {
  const [name, desc] = [strip(r.name.split('/')[1].replace(/_/g, '-')), strip(r.desc)];
  const tags = r.topics.map(strip), skills = v.names.map(strip);
  const s = re.map(ws => ws.reduce((t, w) => t + (w.test(name) ? 5 : 0) + (w.test(desc) ? 3 : 0)
    + Math.min(tags.filter(x => w.test(x)).length, 2) * 1.5
    + (skills.length ? 4 * skills.filter(x => w.test(x)).length / skills.length : 0), 0));
  // Minecraft and smart-home cards mention floor plans but are not architecture tools.
  if (/minecraft|home.assistant/i.test(r.name + ' ' + r.desc)) s[TOPICS.findIndex(t => t[0] === 'architecture')] = 0;
  const rank = s.map((x, i) => [x, i]).filter(x => x[0] >= 1.5).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  if (!rank.length) return [];
  return rank.filter(x => x[0] >= rank[0][0] * .7).slice(0, 3).map(x => TOPICS[x[1]][0]).concat(rank[0][0] < 4 ? ['weak'] : []);
}

const seen = new Set(), list = [], drop = {};
const no = k => { drop[k] = (drop[k] || 0) + 1; };
for (const r of cands.sort((a, b) => b.stars - a.stars)) {
  const v = ver[r.name];
  if (!v) { no('unchecked'); continue; }
  if (!v.count) { no(v.error ? 'error' : 'no SKILL.md'); continue; }
  if (/nsfw|porn|hentai|uncensored|onlyfans/i.test(r.name + ' ' + r.desc + ' ' + r.topics.join(' '))) { no('adult'); continue; }
  if (BLOCK.has(r.name)) { no('blocked'); continue; }
  if (r.stars < MIN_STARS) { no('low stars'); continue; }
  if (Date.now() - new Date(r.pushed) > 365 * 864e5) { no('stale'); continue; }
  // The repo must say it is about skills; big apps that merely contain a SKILL.md are left out.
  const text = `${r.name} ${r.desc}`.toLowerCase();
  const tagged = r.topics.some(t => /skill/.test(t));
  if (!/skill|技能/.test(text) && !(tagged && (/claude|agent|codex/.test(text) || v.files < 400))) { no('not mainly a skill'); continue; }
  const dup = r.desc && r.desc.toLowerCase().slice(0, 90);
  if (dup && dup.length > 40 && seen.has(dup)) { no('copy'); continue; }
  seen.add(dup);
  let t = topics(r, v);
  const weak = t.includes('weak'); t = fixedTopics[r.name] || t.filter(x => x !== 'weak');
  if (!t.length) { if (v.count >= 25) t.push('collections'); else { no('no clear topic'); continue; } }
  else if (v.count >= 100) t = weak ? ['collections', ...t].slice(0, 3) : [...t.slice(0, 2), 'collections'];
  const img = images[r.name], line = oneLine(r), base = `https://raw.githubusercontent.com/${r.name}/HEAD/`;
  // Short keys keep the file small: '~' stands for the repo's own raw file address.
  list.push({ n: r.name, o: line, ...(img && { i: img.u.startsWith(base) ? '~' + img.u.slice(base.length) : img.u, ...(img.a && { a: img.a.slice(0, 80) }) }),
    d: r.desc.replace(/\s+/g, ' ').trim().slice(0, 160).replace(line, ''), s: r.stars, t, c: v.count, k: v.names.slice(0, 6), x: v.scripts ? 1 : 0, u: r.pushed.slice(0, 10) });
}
const all = [...TOPICS.map(t => t.slice(0, 2)), ['collections', 'Big collections']];
const count = {}, kept = list.filter(r => (count[r.t[0]] = (count[r.t[0]] || 0) + 1) <= PER_TOPIC);
const out = { updated: new Date().toLocaleDateString('en-CA'), topics: all.map(([id, name]) => ({ id, name })), repos: kept };
fs.writeFileSync(new URL('../site/repos.json', import.meta.url), `{"updated":${JSON.stringify(out.updated)},"topics":${JSON.stringify(out.topics)},"repos":[\n${kept.map(r => JSON.stringify(r)).join(',\n')}\n]}\n`);
console.log('no one-liner', kept.filter(r => !r.o).length, 'images', kept.filter(r => r.i).length);
console.log('kept', kept.length, 'dropped', drop);
for (const [id, name] of all) { const g = kept.filter(r => r.t[0] === id); console.log(String(g.length).padStart(4), name.padEnd(24), g.slice(0, 4).map(r => r.n.split('/')[1]).join(', '), '| min', g.at(-1)?.s); }
