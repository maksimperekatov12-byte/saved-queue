# Cut the takes into sentence segments at the quietest point near each boundary, insert gaps, write vo.wav + timing.json.
# Take B carries everything except apps/video/meta, which come from take C (re-recorded line: "Монтаж видео и генерация реалистичных роликов"),
# and auto/quality/cost, which come from take D (re-recorded line: "Качество — на уровне конкурентов и лучше").
import subprocess, json, numpy as np
SR = 48000
W = [  # take B forced-alignment words (text, start, end)
("Предприниматели!",0.069,1.2),("Что,",1.36,1.64),("если",1.68,1.92),("одна",2,2.16),("нейросеть",2.24,2.8),("заменит",2.96,3.2),("вам",3.24,3.44),("целую",3.52,3.84),("команду?",3.92,4.56),
("Это",4.8,4.96),("Клод.",5.04,5.56),("Смотрите,",5.68,6.2),("что",6.24,6.32),("вы",6.4,6.48),("научитесь",6.56,6.96),("в",7,7.04),("нём",7.08,7.2),("создавать.",7.28,7.92),
("Презентации",8.08,8.88),("—",8.92,8.96),("от",9,9.04),("часа.",9.12,9.707),
("Многостраничные",9.733,10.48),("сайты",10.56,10.8),("с",10.88,10.92),("оплатой",10.96,11.52),("—",11.56,11.6),("от",11.64,11.68),("одного",11.72,12),("дня.",12.08,12.6),
("Приложения",12.64,13.12),("для",13.147,13.2),("айфона,",13.28,13.76),("андроида",13.84,14.32),("и",14.4,14.48),("веба",14.52,14.96),("—",14.98,15),("прототип",15.02,15.44),("за",15.52,15.6),("один-два",15.68,16.08),("дня.",16.24,16.78),
("Монтаж",16.84,17.12),("видео",17.16,17.52),("и",17.56,17.6),("анимированные",17.72,18.24),("ролики",18.28,18.72),("—",18.747,18.773),("от",18.8,18.96),("тридцати",19.04,19.36),("минут.",19.44,19.93),  # replaced by take C
("Кстати,",19.99,20.52),("этот",20.56,20.72),("ролик",20.8,21.12),("тоже",21.16,21.44),("собран",21.52,21.76),("с",21.84,21.867),("помощью",21.893,22.24),("Клода.",22.28,22.891),
("Запуск",22.96,23.36),("таргета:",23.44,24.027),("креативы",24.053,24.48),("и",24.52,24.56),("тексты",24.64,25.12),("—",25.147,25.173),("за",25.2,25.36),("час.",25.64,25.947),
("А",25.973,26),("рутину",26.12,26.4),("бизнес-процессов",26.44,27.36),("—",27.387,27.413),("тоже",27.44,27.68),("передаём",27.8,28.16),("Клоду.",28.2,28.73),
("Качество",28.8,29.44),("—",29.48,29.52),("на",29.56,29.6),("уровне",29.64,29.92),("конкурентов",30,30.64),("или",30.72,30.8),("лучше.",30.88,31.48),
("А",31.52,31.56),("из",31.6,31.68),("расходов",31.76,32.32),("—",32.34,32.36),("только",32.38,32.64),("подписка,",32.72,33.32),("20",33.36,33.707),("долларов",33.76,34.08),("в",34.16,34.2),("месяц.",34.24,34.84),
("Индивидуальное",34.88,35.52),("обучение,",35.6,36.28),("офлайн,",36.32,36.84),("в",36.88,36.92),("Бишкеке.",36.96,37.707),
("Каждый",37.733,38),("урок",38.08,38.48),("—",38.58,38.68),("готовый",38.78,38.92),("результат.",38.96,39.64),
("Преподаватель",39.68,40.24),("прошёл",40.32,40.56),("обучение",40.6,41.04),("от",41.12,41.2),("Антропик",41.28,41.84),("—",41.867,41.893),("создателей",41.92,42.48),("Клода.",42.56,43.131),
("Пишите",43.2,43.6),("в",43.627,43.653),("личные",43.68,44),("сообщения!",44.08,44.96),
]
WC = [  # take C (audio/vo_C.mp3): same voice and model, apps + video + meta sentences
("Приложения",0,0.56),("для",0.6,0.72),("айфона,",0.8,1.44),("андроида",1.52,2),("и",2.04,2.08),("веба",2.16,2.48),("—",2.72,2.747),("прототип",2.773,3.2),("за",3.28,3.44),("один-два",3.52,4),("дня.",4.08,4.6),
("Монтаж",4.8,5.2),("видео",5.28,5.6),("и",5.68,5.72),("генерация",5.76,6.24),("реалистичных",6.32,6.96),("роликов",7,7.36),("—",7.6,7.653),("от",7.707,7.76),("тридцати",7.84,8.24),("минут.",8.32,8.8),
("Кстати,",9.027,9.6),("этот",9.68,9.92),("ролик",10,10.32),("тоже",10.36,10.64),("собран",10.72,11.04),("с",11.08,11.12),("помощью",11.16,11.52),("Клода.",11.6,12.16),
]
WD = [  # take D (audio/vo_D.mp3): same voice and model, auto + quality + cost sentences
("А",0,0.08),("рутину",0.2,0.48),("бизнес-процессов",0.56,1.52),("—",1.68,1.72),("тоже",1.76,1.92),("передаём",2.04,2.4),("Клоду.",2.44,2.88),
("Качество",3.2,3.84),("—",4,4.027),("на",4.053,4.08),("уровне",4.16,4.48),("конкурентов",4.56,5.2),("и",5.28,5.36),("лучше.",5.44,6),
("А",6.16,6.24),("из",6.32,6.4),("расходов",6.48,6.96),("—",7.12,7.18),("только",7.24,7.36),("подписка,",7.44,8.16),("двадцать",8.24,8.587),("долларов",8.64,8.96),("в",9,9.04),("месяц.",9.12,9.6),
]
FROM = {"apps": "C", "video": "C", "meta": "C", "auto": "D", "quality": "D", "cost": "D"}
# segment = (key, first word index, last word index (inclusive), gap after)
SEG_FIRST = ["Предприниматели!","Это","Презентации","Многостраничные","Приложения","Монтаж","Кстати,","Запуск","А","Качество","А","Индивидуальное","Каждый","Преподаватель","Пишите"]
KEYS = ["hook","intro","pres","sites","apps","video","meta","ads","auto","quality","cost","offer","result","cred","cta"]
GAPS = [0.30,0.40,0.40,0.30,0.20,0.05,0.50,0.40,0.25,0.15,0.45,0.15,0.35,0.30,0.0]
LEAD = 0.30
def load(f):
    raw = subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(raw,np.float32).copy()
SRC = {'B': (load('audio/vo_B.mp3'), W), 'C': (load('audio/vo_C.mp3'), WC), 'D': (load('audio/vo_D.mp3'), WD)}
xb, xc, xd = SRC['B'][0], SRC['C'][0], SRC['D'][0]
def rms(v): return float(np.sqrt(np.mean(v**2)))
# level-match take C to take B over the same three sentences (B 12.6-22.9 s)
SRC['C'] = (xc * (rms(xb[int(12.6*SR):int(22.9*SR)]) / rms(xc)), WC)
SRC['D'] = (xd * (rms(xb[int(25.9*SR):int(34.9*SR)]) / rms(xd)), WD)  # B 25.9-34.9 s: the same three sentences
segs=[]; pos={'B':0,'C':0,'D':0}
for fw,key in zip(SEG_FIRST,KEYS):
    src = FROM.get(key, 'B'); words = SRC[src][1]; i = pos[src]
    while words[i][0]!=fw: i+=1
    segs.append(dict(key=key, src=src, a=i)); pos[src]=i+1
for k,s in enumerate(segs):  # last word: the one before the next segment's first word in this segment's own take, else the take's last word
    words = SRC[s['src']][1]; j = s['a']+1
    nf = SEG_FIRST[k+1] if k+1 < len(segs) else None
    while j < len(words) and words[j][0] != nf: j += 1
    s['b'] = j-1
def quietest(x,t0,t1):
    a,b=max(0,int(t0*SR)),min(len(x),int(t1*SR)); win=int(0.01*SR)
    if b-a<=win: return (t0+t1)/2
    e=[np.sum(x[j:j+win]**2) for j in range(a,b-win,int(0.0025*SR))]
    return (a+int(np.argmin(e))*int(0.0025*SR)+win//2)/SR
def cut_before(x,words,i):  # quiet point between word i-1 and word i
    return 0.0 if i==0 else quietest(x, words[i-1][2]-0.04, words[i][1]+0.03)
fade=int(0.006*SR)
out=[np.zeros(int(LEAD*SR),np.float32)]; t=LEAD; timing=[]
for k,s in enumerate(segs):
    x,words_src = SRC[s['src']]
    c0 = cut_before(x,words_src,s['a'])
    c1 = cut_before(x,words_src,s['b']+1) if s['b']+1<len(words_src) else len(x)/SR
    seg=x[int(c0*SR):int(c1*SR)].astype(np.float32).copy()
    seg[:fade]*=np.linspace(0,1,fade); seg[-fade:]*=np.linspace(1,0,fade)
    shift=t-c0; dur=len(seg)/SR
    words=[dict(w=words_src[j][0],s=round(words_src[j][1]+shift,3),e=round(min(words_src[j][2],c1)+shift,3)) for j in range(s['a'],s['b']+1)]
    timing.append(dict(key=s['key'], text=' '.join(w['w'] for w in words), clip_start=round(t,3), clip_end=round(t+dur,3),
                       speech_start=words[0]['s'], speech_end=words[-1]['e'], words=words))
    out.append(seg); t+=dur
    out.append(np.zeros(int(GAPS[k]*SR),np.float32)); t+=GAPS[k]
y=np.concatenate(out)
y.astype(np.float32).tofile('build/vo.f32')
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','build/vo.f32','build/vo.wav'],check=True)
json.dump(dict(total=round(t,3), lead=LEAD, segments=timing), open('build/timing.json','w'), ensure_ascii=False, indent=1)
for s in timing: print(f"{s['key']:8s} {s['speech_start']:6.2f}-{s['speech_end']:6.2f}  {s['text']}")
print('VO total', round(t,2))
