export const engineeringCategories = [
 'Cilindros y engranajes','Montaje, registro y distorsión','Bobinas, sustratos y consumos',
 'Etiquetas, suaje y troquelado','Anilox y transferencia','Tintas, igualación y química',
 'Colorimetría y preprensa','Mecánica, tensión y vibraciones','Secado, UV, corona y física',
 'Tiempos de producción','Planeación y capacidad','Productividad y KPI','Scrap y desperdicios',
 'Estadística y estudio de tiempos','Control estadístico de calidad','Inventarios y logística',
 'Costos de producción','Mantenimiento industrial','Probabilidad y matemáticas','Conversiones industriales'
];

const PI = Math.PI;
const pct = (part, total) => 100 * part / total;
const change = (before, after) => pct(after - before, before);
const degrees = radians => radians * 180 / PI;
const radians = angle => angle * PI / 180;
const sum = values => values.reduce((total, value) => total + value, 0);
const mean = values => sum(values) / values.length;
const variance = values => sum(values.map(value => (value - mean(values)) ** 2)) / (values.length - 1);

const notes = {
 0:'El desarrollo por engranajes depende de los dientes y del paso circular. El desarrollo geométrico depende del diámetro efectivo.',
 1:'Valida la distorsión con el fabricante de placas y el fingerprint de la máquina.',
 3:'Verifica las holguras con el herramental y el sustrato reales. La vida útil es una estimación.',
 4:'La transferencia depende del fingerprint y de mediciones reales. El BCM por sí solo no determina densidad óptica o calidad.',
 5:'Para ajustes químicos usa las fichas técnicas del proveedor. El pH de una mezcla requiere medición o un modelo químico válido.',
 9:'Captura cada actividad una vez. Los suplementos incluidos en el tiempo estándar no se agregan de nuevo.',
 14:'Los límites de control describen el proceso. Los límites de especificación provienen del requisito del producto.',
 16:'Usa tarifas que eviten contar dos veces mano de obra, depreciación o costos indirectos.'
};

// Each interval retains the numbering in the engineering specification.
const limits = [27,52,69,87,106,137,165,195,212,254,282,301,313,338,360,380,400,412,428,446];
// Field notation carries the canonical unit and domain. Signed values use "~",
// nonnegative values use "+", integers use "#", fractions use "%", lists use "*".
const groups = [
[1,[
 ['Circunferencia','C = π × D','mm','D Diámetro:mm',d=>PI*d],
 ['Diámetro','D = C / π','mm','C Circunferencia:mm',c=>c/PI],
 ['Radio','r = D / 2','mm','D Diámetro:mm',d=>d/2],
 ['Desarrollo por engranajes','R = Z × P','mm','Z Dientes:#;P Paso circular:mm',(z,p)=>z*p],
 ['Número teórico de dientes','Z = R / P','dientes','R Desarrollo:mm;P Paso circular:mm',(r,p)=>r/p],
 ['Diámetro primitivo','Dp = Z × P / π','mm','Z Dientes:#;P Paso circular:mm',(z,p)=>z*p/PI],
 ['Diámetro metálico teórico','Dm = Dp − 2(Ep + Es)','mm','Dp Diámetro primitivo:mm;Ep Espesor de placa:+mm;Es Espesor de sticky back:+mm',(d,p,s)=>d-2*(p+s),'positive'],
 ['Compensación dimensional','K = Dreal + 2(Ep + Es) − Dp','mm','Dreal Diámetro metálico medido:mm;Ep Espesor de placa:+mm;Es Espesor de sticky back:+mm;Dp Diámetro primitivo:mm',(d,p,s,dp)=>d+2*(p+s)-dp],
 ['Diámetro metálico corregido','Dm = Dp − 2(Ep + Es) + K','mm','Dp Diámetro primitivo:mm;Ep Espesor de placa:+mm;Es Espesor de sticky back:+mm;K Compensación:~mm',(d,p,s,k)=>d-2*(p+s)+k,'positive'],
 ['Módulo del engranaje','m = Dp / Z','mm','Dp Diámetro primitivo:mm;Z Dientes:#',(d,z)=>d/z],
 ['Módulo mediante paso circular','m = P / π','mm','P Paso circular:mm',p=>p/PI],
 ['Diámetro exterior de engranaje estándar','De = m(Z + 2)','mm','m Módulo:mm;Z Dientes:#',(m,z)=>m*(z+2)],
 ['Dientes mediante diámetro exterior','Z = De / m − 2','dientes','De Diámetro exterior:mm;m Módulo:mm',(d,m)=>d/m-2,'positive'],
 ['Paso circular','P = π × Dp / Z','mm','Dp Diámetro primitivo:mm;Z Dientes:#',(d,z)=>PI*d/z],
 ['Distancia entre centros','A = (Dp1 + Dp2) / 2','mm','Dp1 Diámetro primitivo conductor:mm;Dp2 Diámetro primitivo conducido:mm',(a,b)=>(a+b)/2],
 ['Relación de transmisión','i = Z2 / Z1','×','Z1 Dientes del conductor:#;Z2 Dientes del conducido:#',(a,b)=>b/a],
 ['Revoluciones transmitidas','RPM2 = RPM1 × Z1 / Z2','rpm','RPM1 Velocidad del conductor:+rpm;Z1 Dientes del conductor:#;Z2 Dientes del conducido:#',(rpm,a,b)=>rpm*a/b],
 ['Velocidad periférica','V = π × D × RPM / 1000','m/min','D Diámetro efectivo:mm;RPM Revoluciones por minuto:+rpm',(d,rpm)=>PI*d*rpm/1000],
 ['Revoluciones del cilindro','RPM = 1000 × V / (π × D)','rpm','V Velocidad periférica:+m/min;D Diámetro efectivo:mm',(v,d)=>1000*v/(PI*d)],
 ['Paso diametral','DP = Z / Dp','dientes/in','Z Dientes:#;Dp Diámetro primitivo:in',(z,d)=>z/d],
 ['Diferencia de desarrollo','ΔR = π(D2 − D1)','mm','D1 Diámetro de referencia:mm;D2 Diámetro comparado:mm',(a,b)=>PI*(b-a)],
 ['Ángulo por diente','θ = 360 / Z','°','Z Dientes:#',z=>360/z],
 ['Espesor total del montaje','Et = Ep + Es','mm','Ep Espesor de placa:+mm;Es Espesor de sticky back:+mm',(p,s)=>p+s],
 ['Diámetro efectivo','Def = Dm + 2Et','mm','Dm Diámetro metálico:mm;Et Espesor total:+mm',(d,t)=>d+2*t],
 ['Desarrollo geométrico','R = π × Def','mm','Def Diámetro efectivo:mm',d=>PI*d],
 ['Diferencia porcentual de diámetro','ΔD% = (D2 − D1) / D1 × 100','%','D1 Diámetro de referencia:mm;D2 Diámetro comparado:mm',change],
 ['Holgura radial entre centros','H = Areal − Ateórica','mm','Areal Distancia real:mm;Ateórica Distancia teórica:mm',(a,b)=>a-b]
]],
[28,[
 ['Desplazamiento angular','X = R × θ / 360','mm','R Desarrollo:mm;θ Ángulo:~°',(r,a)=>r*a/360],
 ['Corrección angular','θ = 360 × X / R','°','X Desplazamiento:~mm;R Desarrollo:mm',(x,r)=>360*x/r],
 ['Desplazamiento por dientes','X = n × P','mm','n Dientes de corrección:~dientes;P Paso circular:mm',(n,p)=>n*p],
 ['Corrección en dientes','n = X / P','dientes','X Desplazamiento:~mm;P Paso circular:mm',(x,p)=>x/p],
 ['Fase entre estaciones','θ = 360 × MOD(L, R) / R','°','L Distancia entre estaciones:+mm;R Desarrollo:mm',(l,r)=>360*(l%r)/r],
 ['Centrado axial','X = (Wc − Wp) / 2','mm','Wc Ancho útil del cilindro:mm;Wp Ancho de placa:mm',(a,b)=>(a-b)/2,'nonnegative'],
 ['Corrección lateral','ΔX = Xobjetivo − Xreal','mm','Xobjetivo Posición objetivo:~mm;Xreal Posición medida:~mm',(a,b)=>a-b],
 ['Paso entre repeticiones','P = R / N','mm','R Desarrollo:mm;N Repeticiones:#',(r,n)=>r/n],
 ['Error progresivo','ΔP = (En − E1) / (n − 1)','mm','En Error final:~mm;E1 Error inicial:~mm;n Repeticiones:#',(a,b,n)=>(a-b)/(n-1)],
 ['Error acumulado','En = n × ΔR','mm','n Repeticiones:#;ΔR Error por repetición:~mm',(n,r)=>n*r],
 ['Constante de distorsión','K = 2π(t − b)','mm','t Espesor de placa:mm;b Espesor de respaldo:+mm',(t,b)=>2*PI*(t-b),'nonnegative'],
 ['Factor de distorsión','F = (R − K) / R','fracción','R Desarrollo:mm;K Constante de distorsión:+mm',(r,k)=>(r-k)/r,'positive'],
 ['Reducción del arte','Red% = (1 − F) × 100','%','F Factor de distorsión:%',f=>(1-f)*100],
 ['Longitud corregida del arte','Lc = Lo × F','mm','Lo Longitud original:mm;F Factor de distorsión:%',(l,f)=>l*f],
 ['Corrección experimental del arte','Ln = La × Lo / Lm','mm','La Longitud actual del arte:mm;Lo Longitud objetivo:mm;Lm Longitud medida en impresión:mm',(a,o,m)=>a*o/m],
 ['Conversión entre factores de distorsión','L2 = L1 × F2 / F1','mm','L1 Longitud actual:mm;F2 Factor nuevo:%;F1 Factor anterior:%',(l,b,a)=>l*b/a],
 ['Montaje axial compensado','Xp = Xs + W + (Gp − Gs) / 2 + K − B','mm','Xs Posición del suaje:~mm;W Compensación W:~mm;Gp Referencia axial de placa:~mm;Gs Referencia axial de suaje:~mm;K Corrección calibrada:~mm;B Desfase de referencia:~mm',(x,w,p,s,k,b)=>x+w+(p-s)/2+k-b],
 ['Variación de espesor','Δt = treal − tnominal','mm','treal Espesor medido:mm;tnominal Espesor nominal:mm',(a,b)=>a-b],
 ['Variación diametral','ΔD = 2 × Δt','mm','Δt Variación de espesor:~mm',t=>2*t],
 ['Variación de circunferencia','ΔR = 2π × Δt','mm','Δt Variación de espesor:~mm',t=>2*PI*t],
 ['Uniformidad de espesor','U = tmáximo − tmínimo','mm','tmáximo Espesor máximo:mm;tmínimo Espesor mínimo:mm',(a,b)=>a-b,'nonnegative'],
 ['Límite superior de espesor','LS = tnominal + tolerancia','mm','tnominal Espesor nominal:mm;tolerancia Tolerancia:+mm',(a,b)=>a+b],
 ['Límite inferior de espesor','LI = tnominal − tolerancia','mm','tnominal Espesor nominal:mm;tolerancia Tolerancia:+mm',(a,b)=>a-b,'nonnegative'],
 ['Desalineación angular','θ = arctan(ΔX / L)','°','ΔX Desviación lateral:~mm;L Longitud de referencia:mm',(x,l)=>degrees(Math.atan(x/l))],
 ['Error relativo de registro','E% = E / R × 100','%','E Error de registro:~mm;R Desarrollo:mm',pct]
]],
[53,[
 ['Longitud de bobina con espesor en mm','L = π(De² − Di²) / (4000 × e)','m','De Diámetro exterior:mm;Di Diámetro interior:mm;e Espesor:mm',(d,i,e)=>PI*(d*d-i*i)/(4000*e),'nonnegative'],
 ['Longitud de bobina con espesor en micras','L = π(De² − Di²) / (4 × e)','m','De Diámetro exterior:mm;Di Diámetro interior:mm;e Espesor:µm',(d,i,e)=>PI*(d*d-i*i)/(4*e),'nonnegative'],
 ['Diámetro exterior de bobina','De = √(Di² + 4000 × e × L / π)','mm','Di Diámetro interior:mm;e Espesor:mm;L Longitud:+m',(d,e,l)=>Math.sqrt(d*d+4000*e*l/PI)],
 ['Área del material','A = L × W','m²','L Longitud:m;W Ancho:m',(l,w)=>l*w],
 ['Peso del material','M = A × G / 1000','kg','A Área:m²;G Gramaje:g/m²',(a,g)=>a*g/1000],
 ['Gramaje por peso y área','G = 1000 × M / A','g/m²','M Masa:kg;A Área:m²',(m,a)=>1000*m/a],
 ['Longitud mediante peso','L = 1000 × M / (G × W)','m','M Masa:kg;G Gramaje:g/m²;W Ancho:m',(m,g,w)=>1000*m/(g*w)],
 ['Gramaje mediante densidad','G = ρ × e','g/m²','ρ Densidad:g/cm³;e Espesor:µm',(r,e)=>r*e],
 ['Peso neto de bobina','Mn = Mbruto − Mnúcleo','kg','Mbruto Masa bruta:kg;Mnúcleo Masa del núcleo:+kg',(a,b)=>a-b,'nonnegative'],
 ['Área aprovechada','Au = L × Wu','m²','L Longitud:m;Wu Ancho útil:m',(l,w)=>l*w],
 ['Aprovechamiento del ancho','A% = Wu / Wt × 100','%','Wu Ancho útil:+mm;Wt Ancho total:mm',pct,'percentage'],
 ['Desperdicio lateral','D% = (Wt − Wu) / Wt × 100','%','Wt Ancho total:mm;Wu Ancho útil:+mm',(a,b)=>pct(a-b,a),'percentage'],
 ['Vueltas aproximadas','N = (De − Di) / (2e)','vueltas','De Diámetro exterior:mm;Di Diámetro interior:mm;e Espesor:mm',(d,i,e)=>(d-i)/(2*e),'nonnegative'],
 ['Espesor estimado','e = π(De² − Di²) / (4000 × L)','mm','De Diámetro exterior:mm;Di Diámetro interior:mm;L Longitud:m',(d,i,l)=>PI*(d*d-i*i)/(4000*l),'positive'],
 ['Costo por metro','Cm = costo / metros','MXN/m','C Costo total:+MXN;L Longitud:m',(c,l)=>c/l],
 ['Costo por metro cuadrado','Cm² = costo / área','MXN/m²','C Costo total:+MXN;A Área:m²',(c,a)=>c/a],
 ['Consumo real de material','Cr = inicial − final','kg','Mi Material inicial:+kg;Mf Material final:+kg',(a,b)=>a-b,'nonnegative']
]],
[70,[
 ['Paso de etiqueta','P = altura + separación','mm','H Altura:mm;S Separación:+mm',(a,b)=>a+b],
 ['Desarrollo del suaje','R = N × P','mm','N Repeticiones:#;P Paso:mm',(n,p)=>n*p],
 ['Cavidades teóricas en desarrollo','N = R / P','cavidades','R Desarrollo:mm;P Paso:mm',(r,p)=>r/p],
 ['Cavidades al eje','N = ENTERO((Wútil + S) / (W + S))','cavidades','Wútil Ancho útil:mm;W Ancho de etiqueta:mm;S Separación:+mm',(u,w,s)=>Math.floor((u+s)/(w+s))],
 ['Cavidades totales','Nt = Neje × Ndesarrollo','cavidades','Neje Cavidades al eje:#;Ndesarrollo Cavidades en desarrollo:#',(a,b)=>a*b],
 ['Etiquetas por metro','E = 1000 × Nt / R','etiquetas/m','Nt Cavidades totales:#;R Desarrollo:mm',(n,r)=>1000*n/r],
 ['Metros necesarios','M = cantidad × R / (1000 × Nt)','m','E Etiquetas:#;R Desarrollo:mm;Nt Cavidades totales:#',(e,r,n)=>e*r/(1000*n)],
 ['Metros por millar','M = R / Nt','m/millar','R Desarrollo:mm;Nt Cavidades totales:#',(r,n)=>r/n],
 ['Millares producidos','Q = M × Nt / R','millares','M Metros producidos:+m;Nt Cavidades totales:#;R Desarrollo:mm',(m,n,r)=>m*n/r],
 ['Etiquetas por minuto','E = V × 1000 × Nt / R','etiquetas/min','V Velocidad:+m/min;Nt Cavidades totales:#;R Desarrollo:mm',(v,n,r)=>v*1000*n/r],
 ['Etiquetas por hora','E = V × 60000 × Nt / R','etiquetas/h','V Velocidad:+m/min;Nt Cavidades totales:#;R Desarrollo:mm',(v,n,r)=>v*60000*n/r],
 ['Área de etiqueta rectangular','A = ancho × altura','mm²','W Ancho:mm;H Altura:mm',(a,b)=>a*b],
 ['Área de etiqueta circular','A = π × r²','mm²','r Radio:mm',r=>PI*r*r],
 ['Aprovechamiento superficial','A% = área de etiquetas / área de material × 100','%','Ae Área de etiquetas:+mm²;Am Área de material:mm²',pct,'percentage'],
 ['Separación en desarrollo','S = R / N − altura','mm','R Desarrollo:mm;N Cavidades en desarrollo:#;H Altura:mm',(r,n,h)=>r/n-h,'nonnegative'],
 ['Diferencia entre suaje y cilindro','ΔR = Rs − Rc','mm','Rs Desarrollo del suaje:mm;Rc Desarrollo del cilindro:mm',(a,b)=>a-b],
 ['Holgura de corte estimada','H = separación efectiva − espesor','mm','S Separación efectiva de corte:+mm;E Espesor del material:mm',(a,b)=>a-b],
 ['Vida útil restante estimada','Vr = vida prevista − metros acumulados','m','V Vida útil prevista:m;M Metros acumulados:+m',(a,b)=>a-b]
]],
[88,[
 ['Conversión de BCM','V ≈ BCM × 1.55','cm³/m²','BCM Volumen:+BCM',v=>v*1.55],
 ['Conversión a BCM','BCM = V / 1.55','BCM','V Volumen superficial:+cm³/m²',v=>v/1.55],
 ['Pérdida de volumen','P% = (BCMnominal − BCMmedido) / BCMnominal × 100','%','N Volumen nominal:BCM;M Volumen medido:+BCM',(a,b)=>pct(a-b,a)],
 ['Volumen conservado','V% = BCMmedido / BCMnominal × 100','%','M Volumen medido:+BCM;N Volumen nominal:BCM',pct],
 ['Recuperación tras limpieza','R% = (BCMdespués − BCMantes) / (BCMnominal − BCMantes) × 100','%','D Volumen después:+BCM;A Volumen antes:+BCM;N Volumen nominal:BCM',(d,a,n)=>n>a?pct(d-a,n-a):NaN],
 ['Paso de celda','P = 25400 / LPI','µm','LPI Lineatura:LPI',l=>25400/l],
 ['Relación anilox–placa','R = LPIanilox / LPIplaca','×','A Lineatura anilox:LPI;P Lineatura de placa:LPI',(a,p)=>a/p],
 ['Película húmeda teórica','H = BCM × 1.55 × η','µm','BCM Volumen:+BCM;η Eficiencia de transferencia:%',(b,e)=>b*1.55*e],
 ['Película seca estimada','Hs = Hh × fracción de sólidos','µm','Hh Película húmeda:+µm;F Sólidos por volumen:%',(h,f)=>h*f],
 ['Volumen transferido estimado','V = área × cobertura × BCM × 1.55 × η','cm³','A Área:m²;C Cobertura:%;BCM Volumen:+BCM;η Eficiencia de transferencia:%',(a,c,b,e)=>a*c*b*1.55*e],
 ['Masa de tinta transferida','M = V × ρ / 1000','kg','V Volumen:+cm³;ρ Densidad:g/cm³',(v,r)=>v*r/1000],
 ['Eficiencia de transferencia','η = volumen transferido / disponible','fracción','V Volumen transferido:+cm³;D Volumen disponible:cm³',(v,d)=>v/d,'fraction'],
 ['Consumo superficial de tinta','C = masa consumida / área','g/m²','M Masa consumida:+g;A Área:m²',(m,a)=>m/a],
 ['Rendimiento de tinta','R = área impresa / kg consumidos','m²/kg','A Área impresa:+m²;M Masa consumida:kg',(a,m)=>a/m],
 ['Relación profundidad–apertura','R% = profundidad / apertura × 100','%','D Profundidad:µm;A Apertura:µm',pct],
 ['Relación punto–apertura','R = diámetro de punto / apertura','×','D Diámetro de punto:µm;A Apertura:µm',(d,a)=>d/a],
 ['Volumen geométrico de celda','V = área de apertura × profundidad × factor','µm³','A Área de apertura:µm²;D Profundidad:µm;F Factor geométrico:%',(a,d,f)=>a*d*f],
 ['Variación de volumen','ΔBCM = BCMmedido − BCMnominal','BCM','M Volumen medido:+BCM;N Volumen nominal:BCM',(a,b)=>a-b],
 ['Costo de tinta transferida','C = kg consumidos × costo por kg','MXN','M Masa consumida:+kg;C Precio unitario:+MXN/kg',(m,c)=>m*c]
]]
];

const paired = (a,b) => {
 if(a.length!==b.length)throw Error('Las dos series deben tener la misma cantidad de datos.');
 return a.map((value,index)=>[value,b[index]]);
};
const dot = (a,b) => sum(paired(a,b).map(([x,y])=>x*y));
const lab = 'Lr Luminosidad de referencia:~;ar Componente a* de referencia:~;br Componente b* de referencia:~;Lm Luminosidad de muestra:~;am Componente a* de muestra:~;bm Componente b* de muestra:~';
const chroma = (a,b)=>Math.hypot(a,b);
const hue = (a,b)=>(degrees(Math.atan2(b,a))+360)%360;
function colorTerms(l,a,b,x,y,z){
 const cr=chroma(a,b),cm=chroma(y,z),dc=cm-cr;
 return {cr,cm,dc,dl:x-l,dh:Math.sqrt(Math.max(0,(y-a)**2+(z-b)**2-dc**2))};
}
function delta2000(l,a,b,x,y,z){
 const c=(chroma(a,b)+chroma(y,z))/2;
 const g=(1-Math.sqrt(c**7/(c**7+25**7)))/2;
 const ap=(1+g)*a,yp=(1+g)*y;
 const c1=chroma(ap,b),c2=chroma(yp,z),h1=hue(ap,b),h2=hue(yp,z);
 const delta=h2-h1;
 const dh=c1*c2===0?0:delta>180?delta-360:delta< -180?delta+360:delta;
 const hp=c1*c2===0?h1+h2:Math.abs(delta)<=180?(h1+h2)/2:(h1+h2+(h1+h2<360?360:-360))/2;
 const lp=(l+x)/2,cp=(c1+c2)/2;
 const cos=v=>Math.cos(radians(v));
 const t=1-.17*cos(hp-30)+.24*cos(2*hp)+.32*cos(3*hp+6)-.20*cos(4*hp-63);
 const sl=1+.015*(lp-50)**2/Math.sqrt(20+(lp-50)**2);
 const sc=1+.045*cp,sh=1+.015*cp*t;
 const rt=-2*Math.sqrt(cp**7/(cp**7+25**7))*Math.sin(radians(60*Math.exp(-(((hp-275)/25)**2))));
 const light=(x-l)/sl,colour=(c2-c1)/sc,angle=2*Math.sqrt(c1*c2)*Math.sin(radians(dh/2))/sh;
 return Math.sqrt(light**2+colour**2+angle**2+rt*colour*angle);
}
groups.push([107,[
 ['Densidad','ρ = masa / volumen','g/cm³','M Masa:g;V Volumen:cm³',(m,v)=>m/v],
 ['Masa por densidad','M = ρ × V','g','ρ Densidad:g/cm³;V Volumen:+cm³',(r,v)=>r*v],
 ['Volumen por densidad','V = M / ρ','cm³','M Masa:+g;ρ Densidad:g/cm³',(m,r)=>m/r],
 ['Porcentaje en masa','P% = masa componente / masa total × 100','%','Mi Masa del componente:+g;Mt Masa total:g',pct,'percentage'],
 ['Masa de componente','Mi = Mt × Pi / 100','g','Mt Masa total:g;Pi Porcentaje del componente:%',(m,p)=>m*p],
 ['Escalado de fórmula','Mi nueva = Mi original × Mt nueva / Mt original','g','Mi Masa original del componente:+g;Mn Masa total nueva:g;Mo Masa total original:g',(m,n,o)=>m*n/o],
 ['Proporción volumétrica a másica','Pi = Vi × ρi / Σ(V × ρ) × 100','%','Vi Volumen del componente:+cm³;ρi Densidad del componente:g/cm³;V Volúmenes de todos los componentes:*cm³;ρ Densidades de todos los componentes:*g/cm³',(v,r,vol,d)=>pct(v*r,dot(vol,d)),'percentage'],
 ['Densidad estimada de mezcla','ρm = ΣMi / Σ(Mi / ρi)','g/cm³','M Masas de componentes:*g;ρ Densidades de componentes:*g/cm³',(m,d)=>sum(m)/sum(paired(m,d).map(([mass,rho])=>mass/rho)),'positive'],
 ['Sólidos totales','Sf = Σ(Mi × Si) / ΣMi','fracción','M Masas de componentes:*g;S Fracciones másicas de sólidos de cada componente:*%',(m,s)=>dot(m,s)/sum(m),'fraction'],
 ['Dilución: volumen final','V2 = C1 × V1 / C2','mL','C1 Concentración inicial:%;V1 Volumen inicial:mL;C2 Concentración objetivo:%',(a,v,b)=>b<=a?a*v/b:NaN],
 ['Adición teórica para modificar concentración','A = M(Pf − Pi) / (Pa − Pf)','g','M Masa inicial:g;Pf Concentración final:%;Pi Concentración inicial:%;Pa Concentración del agregado:%',(m,f,i,a)=>m*(f-i)/(a-f),'nonnegative'],
 ['Adición sobre masa inicial','A = M × P / 100','g','M Masa inicial:g;P Porcentaje del agregado:%',(m,p)=>m*p],
 ['Adición sobre masa final','A = M × P / (100 − P)','g','M Masa inicial:g;P Porcentaje final del agregado:%',(m,p)=>m*p/(1-p)],
 ['pH desde concentración de hidrógeno','pH = −log10[H+]','pH','H Concentración de hidrógeno:mol/L',h=>-Math.log10(h)],
 ['Concentración de hidrógeno','[H+] = 10^(−pH)','mol/L','pH pH medido:~pH',p=>10**(-p),'positive'],
 ['Henderson–Hasselbalch','pH = pKa + log10([A−]/[HA])','pH','pKa Constante de acidez:~;A Concentración de base conjugada:mol/L;HA Concentración de ácido:mol/L',(p,a,h)=>p+Math.log10(a/h)],
 ['Molaridad','C = moles / litros','mol/L','n Cantidad:+mol;V Volumen:L',(n,v)=>n/v],
 ['Cantidad en moles','n = masa / masa molar','mol','M Masa:+g;MM Masa molar:g/mol',(m,mm)=>m/mm],
 ['Viscosidad dinámica','μ = esfuerzo cortante / cizallamiento','Pa·s','τ Esfuerzo cortante:+Pa;γ Velocidad de cizallamiento:s⁻¹',(t,g)=>t/g],
 ['Viscosidad cinemática','ν = μ / ρ','m²/s','μ Viscosidad dinámica:Pa·s;ρ Densidad:kg/m³',(m,r)=>m/r],
 ['Velocidad de cizallamiento aproximada','γ = V / h','s⁻¹','V Velocidad relativa:+m/s;h Espesor de película:m',(v,h)=>v/h],
 ['Esfuerzo cortante','τ = μ × γ','Pa','μ Viscosidad dinámica:Pa·s;γ Velocidad de cizallamiento:+s⁻¹',(m,g)=>m*g],
 ['Variación de viscosidad','ΔV% = (Vfinal − Vinicial) / Vinicial × 100','%','Vi Viscosidad inicial:cP;Vf Viscosidad final:cP',change],
 ['Tasa de evaporación','E = (Mi − Mf) / tiempo','g/min','Mi Masa inicial:g;Mf Masa final:+g;t Tiempo:min',(a,b,t)=>(a-b)/t,'nonnegative'],
 ['Pérdida por evaporación','P% = (Mi − Mf) / Mi × 100','%','Mi Masa inicial:g;Mf Masa final:+g',(a,b)=>pct(a-b,a),'percentage'],
 ['Concentración de pigmento','Cp = masa de pigmento / masa total × 100','%','Mp Masa de pigmento:+g;Mt Masa total:g',pct,'percentage'],
 ['Concentración volumétrica de pigmento','PVC = Vp / (Vp + Va) × 100','%','Vp Volumen de pigmento:+cm³;Va Volumen de aglutinante:+cm³',(p,a)=>pct(p,p+a)],
 ['Absorbancia','A = −log10(T)','×','T Transmitancia:%',t=>-Math.log10(t)],
 ['Beer–Lambert','A = ε × b × c','×','ε Absortividad molar:L/(mol·cm);b Trayectoria óptica:cm;c Concentración:+mol/L',(e,b,c)=>e*b*c],
 ['Kubelka–Munk','K/S = (1 − R)² / (2R)','×','R Reflectancia:%',r=>(1-r)**2/(2*r)],
 ['Viscosidad relativa','Ir = viscosidad medida / de referencia','×','Vm Viscosidad medida:cP;Vr Viscosidad de referencia:cP',(m,r)=>m/r]
]],[138,[
 ['Diferencia de luminosidad','ΔL = Lm − Lr','L*','Lm Luminosidad de muestra:~;Lr Luminosidad de referencia:~',(a,b)=>a-b],
 ['Diferencia rojo–verde','Δa = am − ar','a*','am Componente de muestra:~;ar Componente de referencia:~',(a,b)=>a-b],
 ['Diferencia amarillo–azul','Δb = bm − br','b*','bm Componente de muestra:~;br Componente de referencia:~',(a,b)=>a-b],
 ['Croma','C = √(a² + b²)','C*','a Componente a*:~;b Componente b*:~',chroma],
 ['Ángulo de matiz','h = atan2(b, a) mod 360°','°','a Componente a*:~;b Componente b*:~',(a,b)=>a||b?hue(a,b):NaN],
 ['Diferencia de croma','ΔC = Cm − Cr','C*','Cm Croma de muestra:+;Cr Croma de referencia:+',(a,b)=>a-b],
 ['Delta E 1976','ΔE = √(ΔL² + Δa² + Δb²)','ΔE',lab,(l,a,b,x,y,z)=>Math.hypot(x-l,y-a,z-b)],
 ['Delta E CIE94','ΔE94 = √[(ΔL/kL)² + (ΔC/(1 + K1Cr))² + (ΔH/(1 + K2Cr))²]','ΔE',lab+';kL Factor de luminosidad;K1 Coeficiente de croma:+;K2 Coeficiente de matiz:+',(l,a,b,x,y,z,kl,k1,k2)=>{
  const {cr,dc,dl,dh}=colorTerms(l,a,b,x,y,z);
  return Math.hypot(dl/kl,dc/(1+k1*cr),dh/(1+k2*cr));
 }],
 ['Delta E CIEDE2000','ΔE00 = √(L′² + C′² + H′² + RT C′H′), kL = kC = kH = 1','ΔE',lab,delta2000],
 ['Delta E CMC l:c','ΔECMC = √[(ΔL/lSL)² + (ΔC/cSC)² + (ΔH/SH)²]','ΔE',lab+';l Peso de luminosidad;c Peso de croma',(l,a,b,x,y,z,ll,cc)=>{
  const {cr,dc,dl,dh}=colorTerms(l,a,b,x,y,z),h=hue(a,b);
  const t=h>=164&&h<=345?.56+Math.abs(.2*Math.cos(radians(h+168))):.36+Math.abs(.4*Math.cos(radians(h+35)));
  const f=Math.sqrt(cr**4/(cr**4+1900));
  const sl=l<16?.511:.040975*l/(1+.01765*l),sc=.0638*cr/(1+.0131*cr)+.638;
  return Math.hypot(dl/(ll*sl),dc/(cc*sc),dh/(sc*(f*t+1-f)));
 }],
 ['Conversión LCH a LAB','a = C cos(h), b = C sin(h)','LAB','L Luminosidad:+;C Croma:+;h Ángulo:~°',(l,c,h)=>[l,c*Math.cos(radians(h)),c*Math.sin(radians(h))]],
 ['Densidad óptica','D = −log10(R)','D','R Reflectancia:%',r=>-Math.log10(r)],
 ['Área tonal Murray–Davies','A% = (1 − 10^(−Dt)) / (1 − 10^(−Ds)) × 100','%','Dt Densidad del tono:+D;Ds Densidad del sólido:D',(t,s)=>pct(1-10**(-t),1-10**(-s))],
 ['Área tonal Yule–Nielsen','A% = (1 − 10^(−Dt/n)) / (1 − 10^(−Ds/n)) × 100','%','Dt Densidad del tono:+D;Ds Densidad del sólido:D;n Factor calibrado',(t,s,n)=>pct(1-10**(-t/n),1-10**(-s/n))],
 ['Ganancia de punto TVI','TVI = área tonal impresa − nominal','puntos porcentuales','Ai Área impresa:%;An Área nominal:%',(a,b)=>100*(a-b)],
 ['Crecimiento geométrico de área','G% = ((Df / Di)² − 1) × 100','%','Di Diámetro inicial:µm;Df Diámetro final:µm',(a,b)=>100*((b/a)**2-1)],
 ['Contraste de impresión','C% = (Ds − Dt) / Ds × 100','%','Ds Densidad del sólido:D;Dt Densidad del tono:+D',(s,t)=>pct(s-t,s)],
 ['Trapping Preucil','T% = (D12 − D1) / D2 × 100','%','D12 Densidad de sobreimpresión:+D;D1 Densidad primera tinta:+D;D2 Densidad segunda tinta:D',(o,a,b)=>pct(o-a,b)],
 ['Reducción de ancho de barra','BWR = ancho nominal − ancho impreso','mm','N Ancho nominal:mm;I Ancho impreso:mm',(n,i)=>n-i],
 ['Conversión a píxeles','Px = mm × DPI / 25.4','px','L Longitud:mm;DPI Resolución:DPI',(l,d)=>l*d/25.4],
 ['Tamaño de píxel','P = 25400 / DPI','µm','DPI Resolución:DPI',d=>25400/d],
 ['Paso de trama','P = 25400 / LPI','µm','LPI Lineatura:LPI',l=>25400/l],
 ['Diámetro de punto circular aproximado','D = 2P × √(A / π)','µm','P Paso de trama:µm;A Área tonal:%',(p,a)=>2*p*Math.sqrt(a/PI)],
 ['Frecuencia de moiré','F = √(F1² + F2² − 2F1F2cosθ)','LPI','F1 Frecuencia de primera trama:LPI;F2 Frecuencia de segunda trama:LPI;θ Ángulo relativo:~°',(a,b,t)=>Math.hypot(a-b*Math.cos(radians(t)),b*Math.sin(radians(t)))],
 ['Período del moiré','P = 1 / F','in','F Frecuencia:LPI',f=>1/f],
 ['Cobertura total CMYK','TAC = C + M + Y + K','%','C Cian:%;M Magenta:%;Y Amarillo:%;K Negro:%',(...v)=>sum(v)*100],
 ['SCTV · ISO 20654','SCTV = 100 × ‖Vt − Vp‖ / ‖Vs − Vp‖, en VxVyVz','%','Vp Coordenadas del sustrato:*~;Vt Coordenadas del tono:*~;Vs Coordenadas del sólido:*~',(p,t,s)=>p.length===3?pct(Math.hypot(...paired(t,p).map(([a,b])=>a-b)),Math.hypot(...paired(s,p).map(([a,b])=>a-b))):NaN],
 ['Diferencia promedio de color','ΔEprom = ΣΔE / N','ΔE','ΔE Mediciones ΔE de un mismo método:*',mean]
]]);

const mul=(a,b)=>a*b;
const div=(a,b)=>a/b;
const sub=(a,b)=>a-b;
const add=(a,b)=>a+b;
const ratio=(a,b,c)=>a*b/c;
const timeDifference=(a,b)=>(a-b)/60000;
const shiftedTime=(a,b)=>new Date(a+60000*b).toISOString();
groups.push([166,[
 ['Fuerza','F = m × a','N','m Masa:kg;a Aceleración:~m/s²',mul],
 ['Presión','P = F / A','Pa','F Fuerza:+N;A Área:m²',div],
 ['Fuerza de presión','F = P × A','N','P Presión:+Pa;A Área:m²',mul],
 ['Torque','T = F × r','N·m','F Fuerza:+N;r Brazo:m',mul],
 ['Potencia mecánica','P = T × ω','W','T Torque:+N·m;ω Velocidad angular:+rad/s',mul],
 ['Velocidad angular','ω = 2π × RPM / 60','rad/s','RPM Revoluciones:+rpm',v=>2*PI*v/60],
 ['Tensión de banda','T = torque / radio','N','M Torque:+N·m;r Radio:m',div],
 ['Tensión por ancho','Tw = T / W','N/m','T Tensión:+N;W Ancho:m',div],
 ['Torque de bobinado','M = T × r','N·m','T Tensión:+N;r Radio:m',mul],
 ['Esfuerzo mecánico','σ = F / A','Pa','F Fuerza:~N;A Área:m²',div],
 ['Deformación unitaria','ε = (Lf − Li) / Li','fracción','Li Longitud inicial:mm;Lf Longitud final:mm',(a,b)=>(b-a)/a],
 ['Elongación porcentual','E% = ε × 100','%','ε Deformación unitaria:~fracción',v=>v*100],
 ['Módulo de Young','E = σ / ε','Pa','σ Esfuerzo:~Pa;ε Deformación:~fracción',div,'positive'],
 ['Fuerza de tensión elástica','F = E × A × ε','N','E Módulo elástico:Pa;A Área:m²;ε Deformación:~fracción',(e,a,d)=>e*a*d],
 ['Fuerza de fricción','F = μ × N','N','μ Coeficiente de fricción:+;N Fuerza normal:+N',mul],
 ['Relación de tensiones en rodillo','T2 / T1 = e^(μθ)','×','μ Coeficiente de fricción:+;θ Ángulo de envoltura:+rad',(m,t)=>Math.exp(m*t)],
 ['Frecuencia de rotación','f = RPM / 60','Hz','RPM Revoluciones:+rpm',r=>r/60],
 ['Período de rotación','T = 60 / RPM','s','RPM Revoluciones:rpm',r=>60/r],
 ['Frecuencia de engrane','f = RPM × Z / 60','Hz','RPM Revoluciones:+rpm;Z Dientes:#',(r,z)=>r*z/60],
 ['Frecuencia de defecto repetitivo','f = 1000 × V / (60 × d)','Hz','V Velocidad:+m/min;d Distancia entre marcas:mm',(v,d)=>1000*v/(60*d)],
 ['Distancia entre marcas','d = 1000 × V / (60 × f)','mm','V Velocidad:+m/min;f Frecuencia:Hz',(v,f)=>1000*v/(60*f)],
 ['Frecuencia armónica','fn = n × f','Hz','n Orden armónico:#;f Frecuencia base:Hz',mul],
 ['Velocidad crítica asociada al engrane','Vc = 60 × fn × P / 1000','m/min','fn Frecuencia:Hz;P Paso:mm',(f,p)=>.06*f*p],
 ['Distancia promedio entre marcas','d = L / (N − 1)','mm','L Longitud entre primera y última marca:mm;N Marcas:#',(l,n)=>l/(n-1)],
 ['Excentricidad aproximada','e = TIR / 2','mm','TIR Variación total indicada:+mm',r=>r/2],
 ['Frecuencia natural simplificada','fn = √(k / m) / (2π)','Hz','k Rigidez:N/m;m Masa:kg',(k,m)=>Math.sqrt(k/m)/(2*PI)],
 ['Frecuencia BPFO','BPFO = n × fr / 2 × (1 − d/D cosθ)','Hz','n Elementos rodantes:#;fr Frecuencia de rotación:+Hz;d Diámetro del elemento:mm;D Diámetro primitivo:mm;θ Ángulo de contacto:+°',(n,f,d,D,t)=>d<D?n*f/2*(1-d/D*Math.cos(radians(t))):NaN],
 ['Frecuencia BPFI','BPFI = n × fr / 2 × (1 + d/D cosθ)','Hz','n Elementos rodantes:#;fr Frecuencia de rotación:+Hz;d Diámetro del elemento:mm;D Diámetro primitivo:mm;θ Ángulo de contacto:+°',(n,f,d,D,t)=>d<D?n*f/2*(1+d/D*Math.cos(radians(t))):NaN],
 ['Frecuencia FTF','FTF = fr / 2 × (1 − d/D cosθ)','Hz','fr Frecuencia de rotación:+Hz;d Diámetro del elemento:mm;D Diámetro primitivo:mm;θ Ángulo de contacto:+°',(f,d,D,t)=>d<D?f/2*(1-d/D*Math.cos(radians(t))):NaN],
 ['Frecuencia BSF','BSF = D × fr / (2d) × (1 − (d/D cosθ)²)','Hz','fr Frecuencia de rotación:+Hz;d Diámetro del elemento:mm;D Diámetro primitivo:mm;θ Ángulo de contacto:+°',(f,d,D,t)=>d<D?D*f/(2*d)*(1-(d/D*Math.cos(radians(t)))**2):NaN]
]],[196,[
 ['Tiempo de exposición','T = longitud / velocidad','s','L Longitud de zona:m;V Velocidad:m/s',div],
 ['Dosis UV','D = irradiancia × tiempo','mJ/cm²','I Irradiancia promedio:+mW/cm²;t Tiempo:s',mul],
 ['Irradiancia promedio','I = dosis / tiempo','mW/cm²','D Dosis:+mJ/cm²;t Tiempo:s',div],
 ['Energía eléctrica','E = potencia × tiempo','kWh','P Potencia:+kW;t Tiempo:h',mul],
 ['Costo energético','C = kWh × tarifa','MXN','E Energía:+kWh;T Tarifa:+MXN/kWh',mul],
 ['Dosis corona','D = potencia / (ancho × velocidad)','W·min/m²','P Potencia:+W;W Ancho:m;V Velocidad:m/min',(p,w,v)=>p/(w*v)],
 ['Calor sensible','Q = m × Cp × ΔT','kJ','m Masa:kg;Cp Calor específico:kJ/(kg·K);ΔT Variación térmica:~K',(m,c,t)=>m*c*t],
 ['Calor latente','Q = m × Lv','kJ','m Masa:kg;Lv Calor latente:kJ/kg',mul],
 ['Dilatación térmica','ΔL = α × L × ΔT','mm','α Coeficiente lineal:~K⁻¹;L Longitud:mm;ΔT Variación térmica:~K',(a,l,t)=>a*l*t],
 ['Presión capilar','ΔP = 2γ cosθ / r','Pa','γ Tensión superficial:N/m;θ Ángulo de contacto:+°;r Radio:m',(g,t,r)=>2*g*Math.cos(radians(t))/r],
 ['Trabajo de adhesión Young–Dupré','W = γ × (1 + cosθ)','J/m²','γ Tensión superficial:N/m;θ Ángulo de contacto:+°',(g,t)=>g*(1+Math.cos(radians(t)))],
 ['Coeficiente de extensión','S = γSV − γSL − γLV','N/m','γSV Tensión sólido–vapor:+N/m;γSL Tensión sólido–líquido:+N/m;γLV Tensión líquido–vapor:+N/m',(a,b,c)=>a-b-c],
 ['Fuerza de pelado a 25 mm','F25 = F / ancho × 25','N/25 mm','F Fuerza:+N;W Ancho de probeta:mm',(f,w)=>25*f/w],
 ['Caudal volumétrico','Q = A × V','m³/s','A Área:m²;V Velocidad:+m/s',mul],
 ['Número de Reynolds','Re = ρ × V × D / μ','×','ρ Densidad:kg/m³;V Velocidad:+m/s;D Diámetro:m;μ Viscosidad dinámica:Pa·s',(r,v,d,m)=>r*v*d/m],
 ['Humedad relativa','HR = presión de vapor / saturación × 100','%','Pv Presión parcial:+Pa;Ps Presión de saturación:Pa',pct,'percentage'],
 ['Eficiencia energética','η = energía útil / consumida × 100','%','Eu Energía útil:+kWh;Ec Energía consumida:kWh',pct,'percentage']
]],[213,[
 ['Velocidad de producción','V = metros / minutos','m/min','L Metros:+m;T Tiempo:min',div],
 ['Velocidad por segundos por metro','V = 60 / segundos por metro','m/min','S Segundos por metro:s/m',s=>60/s],
 ['Segundos por metro','S = 60 / V','s/m','V Velocidad:m/min',v=>60/v],
 ['Tiempo de producción','T = metros / velocidad','min','M Metraje:+m;V Velocidad:m/min',div],
 ['Metros producidos','M = velocidad × tiempo','m','V Velocidad:+m/min;T Tiempo:+min',mul],
 ['Tiempo de ciclo','Tc = tiempo / unidades producidas','min/unidad','T Tiempo:min;Q Unidades:#',div],
 ['Producción por hora','Q = velocidad × 60','m/h','V Velocidad:+m/min',v=>60*v],
 ['Producción por turno','Q = velocidad × minutos efectivos','m','V Velocidad:+m/min;T Minutos efectivos:+min',mul],
 ['Tiempo promedio','Tp = Σtiempos / N','min','T Tiempos observados:*min',mean],
 ['Tiempo promedio ponderado','Tp = Σ(Ti × Wi) / ΣWi','min','T Tiempos:*min;W Pesos:*',(t,w)=>dot(t,w)/sum(w)],
 ['Tiempo normal','Tn = tiempo observado × factor de ritmo','min','T Tiempo observado:min;F Factor de ritmo',mul],
 ['Tiempo estándar sobre jornada','Te = Tn / (1 − S)','min','Tn Tiempo normal:min;S Suplemento sobre jornada:%',(t,s)=>t/(1-s)],
 ['Tiempo estándar sobre tiempo normal','Te = Tn × (1 + S)','min','Tn Tiempo normal:min;S Suplemento sobre tiempo normal:%',(t,s)=>t*(1+s)],
 ['Suplemento total','S = Spersonal + Sfatiga + Sdemoras','%','Sp Suplemento personal:%;Sf Suplemento de fatiga:%;Sd Demoras inevitables:%',(...v)=>100*sum(v)],
 ['Suplemento observado','S = tiempo de suplementos / observado','fracción','Ts Tiempo de suplementos:+min;To Tiempo observado:min',div,'fraction'],
 ['Tiempo de preparación','Tp = Σtiempos de preparación','min','T Duraciones de actividades:*min',sum],
 ['Tiempo de montaje','Tm = Σtiempos de montaje','min','T Duraciones de montaje:*min',sum],
 ['Tiempo de ajuste','Ta = Σtiempos de ajuste','min','T Duraciones de ajuste:*min',sum],
 ['Tiempo de limpieza','Tl = Σtiempos de limpieza','min','T Duraciones de limpieza:*min',sum],
 ['Tiempo de cambios de bobina','Tcb = cambios × tiempo promedio','min','N Número de cambios:+;T Tiempo por cambio:+min',mul],
 ['Número de bobinas','N = REDONDEAR.MAS(metros / metros útiles)','bobinas','M Metraje requerido:+m;U Metros útiles por bobina:m',(m,u)=>Math.ceil(m/u)],
 ['Número de cambios','Nc = MAX(0, N − 1)','cambios','N Bobinas:#',n=>Math.max(0,n-1)],
 ['Tiempo de necesidades personales','Tnp = frecuencia × duración promedio','min','N Frecuencia observada:+;T Duración por necesidad:+min',mul],
 ['Tiempo de inspección','Ti = número de inspecciones × tiempo promedio','min','N Inspecciones:+;T Duración por inspección:+min',mul],
 ['Tiempo de entrega','Te = número de entregas × tiempo promedio','min','N Entregas:+;T Duración por entrega:+min',mul],
 ['Tiempo de paro','Tparo = Σduraciones de paros','min','T Paros sin solapamientos:*min',sum],
 ['Tiempo efectivo','Tef = tiempo disponible − improductivos','min','Td Tiempo disponible:+min;Ti Tiempos improductivos:+min',sub,'nonnegative'],
 ['Tiempo total de orden','Ttotal = preparación + montaje + ajuste + corrida + cambios + inspecciones + limpieza + suplementos','min','P Preparación:+min;M Montaje:+min;A Ajuste:+min;C Corrida:+min;B Cambios:+min;I Inspecciones:+min;L Limpieza:+min;S Suplementos aún no incluidos:+min',(...v)=>sum(v)],
 ['Reserva de contingencia','Tr = tiempo base × porcentaje','min','Tb Tiempo base:+min;P Reserva:%',mul],
 ['Tiempo total con reserva','Ttotal = tiempo base + reserva','min','Tb Tiempo base:+min;Tr Reserva:+min',add],
 ['Hora de finalización','Hfin = Hinicio + duración','fecha','Hi Inicio:fecha;T Duración:+min',shiftedTime],
 ['Hora de inicio necesaria','Hinicio = Hentrega − duración','fecha','He Fecha de entrega:fecha;T Duración:+min',(a,b)=>shiftedTime(a,-b)],
 ['Desviación de tiempo','ΔT = Treal − Tprogramado','min','Tr Tiempo real:+min;Tp Tiempo programado:+min',sub],
 ['Desviación porcentual de tiempo','ΔT% = (Treal − Tprogramado) / Tprogramado × 100','%','Tp Tiempo programado:min;Tr Tiempo real:+min',change],
 ['Tiempo restante','Tr = metros pendientes / velocidad efectiva','min','M Metros pendientes:+m;V Velocidad efectiva:m/min',div],
 ['Velocidad requerida','Vr = metros pendientes / minutos disponibles','m/min','M Metros pendientes:+m;T Minutos disponibles:min',div],
 ['Tiempo de espera','Te = inicio real − disponibilidad','min','I Inicio real:fecha;D Disponible desde:fecha',timeDifference,'nonnegative'],
 ['Lead time','LT = terminación − solicitud','min','F Terminación:fecha;S Solicitud:fecha',timeDifference,'nonnegative'],
 ['Tiempo de valor agregado','TVA = Σtiempos con valor agregado','min','T Duraciones de actividades con valor agregado:*min',sum],
 ['Eficiencia de flujo','E% = TVA / lead time × 100','%','TVA Tiempo de valor agregado:+min;LT Lead time:min',pct,'percentage'],
 ['Tiempo de máquina detenida','Td = Σparos de máquina','min','T Duraciones sin solapamientos:*min',sum],
 ['Porcentaje de tiempo detenido','P% = Td / tiempo programado × 100','%','Td Tiempo detenido:+min;Tp Tiempo programado:min',pct,'percentage']
]]);

const ceilRatio=(a,b)=>Math.ceil(a/b);
const product=values=>values.reduce((result,value)=>result*value,1);
const reduction=(before,after)=>-change(before,after);
const deviations=(actual,forecast)=>paired(actual,forecast).map(([a,b])=>a-b);
const sorted=values=>[...values].sort((a,b)=>a-b);
const percentile=(values,p)=>sorted(values)[Math.max(0,Math.ceil(p*values.length)-1)];
function regression(x,y){
 const points=paired(x,y),xm=mean(x),ym=mean(y);
 const cross=sum(points.map(([a,b])=>(a-xm)*(b-ym)));
 const xx=sum(x.map(v=>(v-xm)**2)),yy=sum(y.map(v=>(v-ym)**2));
 return {slope:cross/xx,intercept:ym-cross/xx*xm,r:cross/Math.sqrt(xx*yy)};
}
groups.push([255,[
 ['Takt time','TT = tiempo disponible / demanda','min/unidad','T Tiempo disponible:min;D Demanda:#',div],
 ['Capacidad teórica','C = tiempo disponible / ciclo ideal','unidades','T Tiempo disponible:+min;Tc Ciclo ideal:min/unidad',div],
 ['Capacidad efectiva','Ce = tiempo efectivo / ciclo estándar','unidades','T Tiempo efectivo:+min;Tc Ciclo estándar:min/unidad',div],
 ['Capacidad en metros','C = velocidad × tiempo efectivo','m','V Velocidad:+m/min;T Tiempo efectivo:+min',mul],
 ['Carga de trabajo','Ct = Σtiempos estándar de órdenes','min','T Tiempos estándar:*min',sum],
 ['Saturación','S% = carga / capacidad disponible × 100','%','C Carga:+min;T Capacidad disponible:min',pct],
 ['Capacidad restante','Cr = capacidad disponible − carga','min','T Capacidad disponible:+min;C Carga:+min',sub],
 ['Máquinas requeridas','N = REDONDEAR.MAS(carga / capacidad por máquina)','máquinas','C Carga total:+min;M Capacidad por máquina:min',ceilRatio],
 ['Personal requerido','N = REDONDEAR.MAS(trabajo total / tiempo por persona)','personas','C Contenido total:+min;P Tiempo disponible por persona:min',ceilRatio],
 ['Productividad laboral','P = producción buena / horas-hombre','unidades/hh','Q Producción buena:+;HH Horas-hombre:h',div],
 ['Horas-hombre','HH = Σhoras trabajadas','hh','T Horas por persona:*h',sum],
 ['Eficiencia laboral','E% = horas estándar ganadas / reales × 100','%','He Horas estándar ganadas:+h;Hr Horas reales:h',pct],
 ['Utilización','U% = tiempo utilizado / disponible × 100','%','Tu Tiempo utilizado:+min;Td Tiempo disponible:min',pct,'percentage'],
 ['Eficiencia de balanceo','E% = Σtiempos / (N × ciclo) × 100','%','T Tiempo total de tareas:+min;N Estaciones:#;C Tiempo de ciclo:min',(t,n,c)=>pct(t,n*c),'percentage'],
 ['Tiempo ocioso de balanceo','To = N × ciclo − Σtiempos','min','N Estaciones:#;C Tiempo de ciclo:min;T Tiempo total de tareas:+min',(n,c,t)=>n*c-t,'nonnegative'],
 ['Cuello de botella','Operación con menor capacidad efectiva','operación','C Capacidad por operación en orden:*',(values)=>values.flatMap((v,i)=>v===Math.min(...values)?[i+1]:[])],
 ['Capacidad de línea','C = MIN(capacidades efectivas)','unidades/h','C Capacidades por operación:*',v=>Math.min(...v)],
 ['Índice crítico de prioridad','IC = tiempo hasta entrega / trabajo restante','×','T Tiempo hasta entrega:~min;W Trabajo restante:min',div],
 ['Atraso','A = MAX(0, terminación − fecha comprometida)','min','F Fecha de terminación:fecha;C Fecha comprometida:fecha',(a,b)=>Math.max(0,timeDifference(a,b))],
 ['Holgura','H = tiempo hasta entrega − trabajo restante','min','T Tiempo hasta entrega:~min;W Trabajo restante:+min',sub],
 ['Cumplimiento del programa','C% = órdenes a tiempo / programadas × 100','%','A Órdenes terminadas según programa:+;P Órdenes programadas:#',pct,'percentage'],
 ['Entregas a tiempo OTD','OTD = entregas puntuales / totales × 100','%','P Entregas puntuales:+;T Entregas totales:#',pct,'percentage'],
 ['OTIF','OTIF = órdenes completas y puntuales / totales × 100','%','P Órdenes completas y puntuales:+;T Órdenes totales:#',pct,'percentage'],
 ['Trabajo en proceso','WIP = throughput × lead time','unidades','TH Throughput:+unidades/h;LT Tiempo de flujo:h',mul],
 ['Throughput','TH = unidades terminadas / tiempo','unidades/h','Q Unidades terminadas:+;T Tiempo:h',div],
 ['Tiempo de flujo estimado','LT = WIP / throughput','h','WIP Trabajo en proceso:+unidades;TH Throughput:unidades/h',div],
 ['Capacidad de rebobinado','C = velocidad efectiva × tiempo disponible','m','V Velocidad efectiva:+m/min;T Tiempo disponible:+min',mul],
 ['Producción pendiente','P = solicitada − buena terminada','unidades','S Cantidad solicitada:+;B Cantidad buena terminada:+',sub]
]],[283,[
 ['Disponibilidad','A = tiempo operativo / programado','fracción','To Tiempo operativo:+min;Tp Tiempo programado:min',div,'fraction'],
 ['Rendimiento','R = producción real / ideal','fracción','Q Producción real:+;Qi Producción ideal durante tiempo operativo:',div],
 ['Calidad','Q = producción buena / total','fracción','B Producción buena:+;T Producción total:',div,'fraction'],
 ['OEE','OEE% = A × R × Q × 100','%','A Disponibilidad:%;R Rendimiento:%;Q Calidad:%',(a,r,q)=>a*r*q*100],
 ['TEEP','TEEP% = OEE × utilización × 100','%','OEE OEE:%;U Utilización de tiempo calendario:%',(o,u)=>o*u*100],
 ['Productividad','P = producción / recursos utilizados','unidades/recurso','Q Producción:+;R Recursos utilizados:',div],
 ['Eficiencia de producción','E% = real / estándar × 100','%','R Producción real:+;S Producción estándar:',pct],
 ['Cumplimiento de meta','C% = producción buena / meta × 100','%','B Producción buena:+;M Meta:',pct],
 ['Scrap porcentual','S% = desperdicio / consumo × 100','%','D Metros desperdiciados:+m;C Metros consumidos:m',pct,'percentage'],
 ['Rendimiento de material','Y% = material bueno / consumido × 100','%','B Metros buenos:+m;C Metros consumidos:m',pct,'percentage'],
 ['First Pass Yield','FPY = buenas sin retrabajo / procesadas × 100','%','B Unidades buenas sin retrabajo:+;P Unidades procesadas:#',pct,'percentage'],
 ['Rolled Throughput Yield','RTY = FPY1 × … × FPYn','fracción','FPY Rendimientos de etapas:*%',product],
 ['Retrabajo','R% = retrabajadas / procesadas × 100','%','R Unidades retrabajadas:+;P Unidades procesadas:#',pct,'percentage'],
 ['Reducción de tiempo','R% = (anterior − nuevo) / anterior × 100','%','A Tiempo anterior:min;N Tiempo nuevo:+min',reduction],
 ['Incremento de productividad','I% = (nueva − anterior) / anterior × 100','%','A Productividad anterior:;N Productividad nueva:+',change],
 ['Ahorro de tiempo','A = anterior − nuevo','min','A Tiempo anterior:+min;N Tiempo nuevo:+min',sub],
 ['Ahorro económico','A = costo anterior − costo nuevo','MXN','A Costo anterior:+MXN;N Costo nuevo:+MXN',sub],
 ['Pareto individual','P% = frecuencia de causa / total × 100','%','F Frecuencia de la causa:+;T Frecuencia total:#',pct,'percentage'],
 ['Pareto acumulado','Pa% = Σporcentajes ordenados','%','P Participaciones de las primeras causas:*%',p=>sum(p)*100,'percentage']
]],[302,[
 ['Metros de scrap','Ms = metros consumidos − buenos','m','C Metros consumidos:+m;B Metros buenos:+m',sub,'nonnegative'],
 ['Scrap de preparación','Sp = metros antes de liberar producción','m','M Metros consumidos antes de liberar:+m',x=>x],
 ['Scrap de ajustes','Sa = Σmetros utilizados en ajustes','m','M Metros por ajuste:*m',sum],
 ['Scrap por cambios','Sc = cambios × scrap promedio','m','N Cambios:+;S Metros por cambio:+m',mul],
 ['Scrap total','St = Σscrap por categorías','m','S Metros por categoría sin duplicar:*m',sum],
 ['Material bruto requerido','Mb = metros buenos / (1 − scrap)','m','M Metros buenos:+m;S Scrap variable:%',(m,s)=>m/(1-s)],
 ['Material con desperdicio fijo','Mt = desperdicio fijo + metros buenos / (1 − scrap variable)','m','D Desperdicio fijo:+m;M Metros buenos:+m;S Scrap variable:%',(d,m,s)=>d+m/(1-s)],
 ['Etiquetas desperdiciadas','E = metros scrap × etiquetas por metro','etiquetas','M Metros de scrap:+m;E Etiquetas por metro:etiquetas/m',mul],
 ['Costo del desperdicio','C = metros scrap × costo por metro','MXN','M Metros de scrap:+m;C Costo por metro:+MXN/m',mul],
 ['Scrap por millar','S = metros scrap / millares buenos','m/millar','M Metros de scrap:+m;Q Millares buenos:',div],
 ['Reducción de scrap','R% = (anterior − nuevo) / anterior × 100','%','A Scrap anterior:m;N Scrap nuevo:+m',reduction],
 ['Desperdicio por paro','D = número de paros × desperdicio promedio','m','N Paros:+;M Metros por paro:+m',mul]
]],[314,[
 ['Media','X̄ = ΣXi / N','unidad de entrada','X Observaciones:*~',mean],
 ['Mediana','Valor central de las observaciones ordenadas','unidad de entrada','X Observaciones:*~',v=>{const s=sorted(v),i=Math.floor(s.length/2);return s.length%2?s[i]:(s[i-1]+s[i])/2;}],
 ['Moda','Valor o valores de mayor frecuencia','unidad de entrada','X Observaciones:*~',v=>{const counts=new Map();for(const value of v)counts.set(value,(counts.get(value)||0)+1);const max=Math.max(...counts.values());return max>1?[...counts].filter(([,n])=>n===max).map(([value])=>value):'Sin moda';}],
 ['Rango','R = Xmáximo − Xmínimo','unidad de entrada','X Observaciones:*~',v=>Math.max(...v)-Math.min(...v)],
 ['Varianza muestral','S² = Σ(Xi − X̄)² / (N − 1)','unidad²','X Observaciones:*~',variance],
 ['Desviación estándar muestral','S = √S²','unidad de entrada','X Observaciones:*~',v=>Math.sqrt(variance(v))],
 ['Coeficiente de variación','CV% = S / X̄ × 100','%','X Observaciones de escala de razón:*',v=>pct(Math.sqrt(variance(v)),mean(v))],
 ['Error estándar','EE = S / √N','unidad de entrada','X Observaciones:*~',v=>Math.sqrt(variance(v)/v.length)],
 ['Intervalo de confianza de la media','IC = X̄ ± t × S / √N','unidad de entrada','X Observaciones:*~;t Cuantil t para confianza y grados de libertad',(v,t)=>{const error=t*Math.sqrt(variance(v)/v.length);return [mean(v)-error,mean(v)+error];}],
 ['Tamaño de muestra aproximado','N = REDONDEAR.MAS((Z × S / E)²)','observaciones','Z Cuantil normal;S Desviación;E Error absoluto',(z,s,e)=>Math.ceil((z*s/e)**2)],
 ['Tamaño de muestra con precisión relativa','N = REDONDEAR.MAS((Z × S / (r × X̄))²)','observaciones','Z Cuantil normal;S Desviación;r Error relativo:%;X Media estimada',(z,s,r,m)=>Math.ceil((z*s/(r*m))**2)],
 ['Tiempo esperado PERT','Te = (To + 4Tm + Tp) / 6','min','To Optimista:+min;Tm Más probable:min;Tp Pesimista:min',(o,m,p)=>o<=m&&m<=p?(o+4*m+p)/6:NaN],
 ['Desviación PERT','S = (Tp − To) / 6','min','Tp Pesimista:min;To Optimista:+min',(p,o)=>(p-o)/6,'nonnegative'],
 ['Varianza PERT','V = ((Tp − To) / 6)²','min²','Tp Pesimista:min;To Optimista:+min',(p,o)=>p>=o?((p-o)/6)**2:NaN],
 ['Puntuación normal estandarizada','Z = (X − μ) / σ','×','X Valor:~;μ Media:~;σ Desviación',(x,m,s)=>(x-m)/s],
 ['Percentil empírico','Pp = dato ordenado en posición ⌈pN⌉','unidad de entrada','X Observaciones:*~;p Percentil:%',percentile],
 ['Media móvil','MM = Σúltimos N / N','unidad de entrada','X Serie en orden cronológico:*~;N Ventana:#',(v,n)=>n<=v.length?mean(v.slice(-n)):NaN],
 ['Suavización exponencial','Ft+1 = αAt + (1 − α)Ft','unidad de entrada','α Peso del dato real:%;At Dato real:~;Ft Pronóstico previo:~',(a,v,f)=>a*v+(1-a)*f],
 ['Error de pronóstico','E = valor real − pronóstico','unidad de entrada','R Valor real:~;P Pronóstico:~',sub],
 ['MAE','MAE = Σ|real − pronóstico| / N','unidad de entrada','R Valores reales:*~;P Pronósticos:*~',(a,b)=>mean(deviations(a,b).map(Math.abs))],
 ['RMSE','RMSE = √(Σ(real − pronóstico)² / N)','unidad de entrada','R Valores reales:*~;P Pronósticos:*~',(a,b)=>Math.sqrt(mean(deviations(a,b).map(v=>v*v)))],
 ['MAPE','MAPE = Σ|(real − pronóstico) / real| × 100 / N','%','R Valores reales distintos de cero:*~;P Pronósticos:*~',(a,b)=>100*mean(paired(a,b).map(([v,f])=>Math.abs((v-f)/v)))],
 ['Regresión lineal','Y = a + bX, b = Σ(X−X̄)(Y−Ȳ) / Σ(X−X̄)²','a, b, Y','X Observaciones independientes:*~;Y Observaciones dependientes:*~;Xp Valor para pronosticar:~',(x,y,xp)=>{const {slope,intercept}=regression(x,y);return [intercept,slope,intercept+slope*xp];}],
 ['Correlación de Pearson','r = covarianza(X,Y) / (Sx × Sy)','×','X Primera serie:*~;Y Segunda serie:*~',(x,y)=>regression(x,y).r],
 ['Probabilidad empírica de terminar a tiempo','P = duraciones ≤ tiempo disponible / observaciones','fracción','T Duraciones históricas:*min;A Tiempo disponible:+min',(v,t)=>{if(v.length<2)throw Error('Introduce al menos dos duraciones comparables.');return v.filter(x=>x<=t).length/v.length;}]
]]);

const capability=(upper,lower,sigma)=>upper>lower?(upper-lower)/(6*sigma):NaN;
const centredCapability=(upper,lower,average,sigma)=>upper>lower?Math.min(upper-average,average-lower)/(3*sigma):NaN;
const choose=(n,r)=>{
 if(r>n||r<0||!Number.isInteger(r))throw Error('La selección debe ser un entero entre cero y el total.');
 let result=1;
 for(let k=1;k<=Math.min(r,n-r);k++)result=result*(n-k+1)/k;
 return result;
};
groups.push([339,[
 ['Porcentaje de defectuosos','D% = defectuosas / inspeccionadas × 100','%','D Unidades defectuosas:+;I Unidades inspeccionadas:#',pct,'percentage'],
 ['Defectos por unidad','DPU = defectos / unidades','defectos/unidad','D Defectos:+;U Unidades:#',div],
 ['Defectos por oportunidad','DPO = defectos / (unidades × oportunidades)','fracción','D Defectos:+;U Unidades:#;O Oportunidades por unidad:#',(d,u,o)=>d/(u*o),'fraction'],
 ['DPMO','DPMO = DPO × 1,000,000','defectos/millón','DPO Defectos por oportunidad:%',v=>v*1e6],
 ['PPM','PPM = defectuosas / total × 1,000,000','unidades/millón','D Unidades defectuosas:+;T Unidades totales:#',(d,t)=>d<=t?1e6*d/t:NaN],
 ['Capacidad Cp','Cp = (LSE − LIE) / (6σ)','×','LSE Límite superior de especificación:~;LIE Límite inferior de especificación:~;σ Desviación dentro del subgrupo:',capability],
 ['Capacidad Cpk','Cpk = MIN(LSE − μ, μ − LIE) / (3σ)','×','LSE Límite superior de especificación:~;LIE Límite inferior de especificación:~;μ Media:~;σ Desviación dentro del subgrupo:',centredCapability],
 ['Desempeño Pp','Pp = (LSE − LIE) / (6Sglobal)','×','LSE Límite superior de especificación:~;LIE Límite inferior de especificación:~;S Desviación global:',capability],
 ['Desempeño Ppk','Ppk = MIN(LSE − μ, μ − LIE) / (3Sglobal)','×','LSE Límite superior de especificación:~;LIE Límite inferior de especificación:~;μ Media:~;S Desviación global:',centredCapability],
 ['Rango móvil','MR = |Xi − Xi−1|','unidad de entrada','Xi Observación actual:~;Xa Observación anterior:~',(x,a)=>Math.abs(x-a)],
 ['Sigma por rango móvil','σ = MRprom / 1.128','unidad de entrada','MR Rango móvil promedio:+',r=>r/1.128],
 ['Límite superior de individuales','LSC = X̄ + 3σ','unidad de entrada','X Media:~;σ Desviación:+',(x,s)=>x+3*s],
 ['Límite inferior de individuales','LIC = X̄ − 3σ','unidad de entrada','X Media:~;σ Desviación:+',(x,s)=>x-3*s],
 ['Límite superior de rango móvil','LSC = 3.267 × MRprom','unidad de entrada','MR Rango móvil promedio:+',r=>3.267*r],
 ['Límite inferior de rango móvil','LIC = 0','unidad de entrada','',()=>0],
 ['Límites de gráfica X̄–R','LIC, LSC = X̿ ± A2 × R̄','unidad de entrada','X Media de medias:~;A2 Constante para tamaño del subgrupo:;R Rango promedio:+',(x,a,r)=>[x-a*r,x+a*r]],
 ['Límites de gráfica R','LIC = D3 × R̄, LSC = D4 × R̄','unidad de entrada','D3 Constante inferior:+;D4 Constante superior:;R Rango promedio:+',(a,b,r)=>a<=b?[a*r,b*r]:NaN],
 ['Límites de gráfica p','p̄ ± 3√(p̄(1 − p̄)/N)','fracción','p Proporción media:%;N Tamaño de muestra:#',(p,n)=>{const s=3*Math.sqrt(p*(1-p)/n);return [Math.max(0,p-s),Math.min(1,p+s)];}],
 ['Límites de gráfica c','c̄ ± 3√c̄','defectos','c Defectos medios por unidad de inspección:+',c=>[Math.max(0,c-3*Math.sqrt(c)),c+3*Math.sqrt(c)]],
 ['Error de medición','E = medido − referencia','unidad de entrada','M Valor medido:~;R Valor de referencia:~',sub],
 ['Error relativo de medición','E% = error / referencia × 100','%','E Error:~;R Valor de referencia:~',pct],
 ['Fuera de especificación','P% = fuera de tolerancia / mediciones × 100','%','F Mediciones fuera de tolerancia:+;T Mediciones totales:#',pct,'percentage']
]],[361,[
 ['Inventario final','If = Ii + entradas − salidas','kg','Ii Inventario inicial:+kg;E Entradas:+kg;S Salidas:+kg',(i,e,s)=>i+e-s],
 ['Inventario disponible','Id = físico − reservado','kg','F Existencias físicas:+kg;R Existencias reservadas:+kg',sub],
 ['Consumo promedio diario','Cpd = consumo / días','kg/día','C Consumo del período:+kg;D Días:día',div],
 ['Cobertura de inventario','D = disponible / consumo diario','día','I Inventario disponible:+kg;C Consumo diario:kg/día',div],
 ['Punto de reorden','PR = demanda diaria × lead time + seguridad','kg','D Demanda diaria:+kg/día;L Plazo de entrega:día;S Stock de seguridad:+kg',(d,l,s)=>d*l+s],
 ['Stock de seguridad','SS = Z × σd × √LT','kg','Z Factor de servicio:+;σd Desviación de demanda diaria:+kg;LT Días de entrega constantes:día',(z,s,t)=>z*s*Math.sqrt(t)],
 ['Inventario promedio','Ip = (Ii + If) / 2','kg','Ii Inventario inicial:+kg;If Inventario final:+kg',(a,b)=>(a+b)/2],
 ['Rotación de inventario','R = consumo / inventario promedio','×','C Consumo anual:+kg;I Inventario promedio:kg',div],
 ['Días de inventario','D = días del período / rotación','día','D Días del período:día;R Rotación del mismo período:',div],
 ['Lote económico EOQ','Q = √(2DS/H)','unidades','D Demanda anual:+;S Costo por pedido:MXN;H Costo anual de mantener una unidad:MXN',(d,s,h)=>Math.sqrt(2*d*s/h)],
 ['Inventario máximo','Imax = reorden + lote de reposición','kg','PR Punto de reorden:+kg;Q Lote de reposición:+kg',add],
 ['Cantidad a solicitar','Q = MAX(0, objetivo − posición)','kg','O Inventario objetivo:+kg;P Posición:~kg',(a,b)=>Math.max(0,a-b)],
 ['Posición de inventario','PI = existencias + pedidos − compromisos','kg','I Existencias:+kg;P Pedidos pendientes:+kg;C Compromisos:+kg',(i,p,c)=>i+p-c],
 ['Valor de inventario','Vi = Σcantidad × costo unitario','MXN','Q Cantidades por referencia:*kg;C Costos unitarios:*MXN/kg',dot],
 ['Diferencia de inventario','ΔI = físico − registrado','kg','F Existencias físicas:+kg;R Existencias registradas:~kg',sub],
 ['Exactitud de inventario','E% = referencias correctas / auditadas × 100','%','C Referencias correctas:+;A Referencias auditadas:#',pct,'percentage'],
 ['Reducción de inventario','R% = (Vi − Vf) / Vi × 100','%','Vi Valor inicial:MXN;Vf Valor final:+MXN',reduction],
 ['Costo de almacenamiento','C = inventario valorizado × tasa','MXN','I Inventario promedio valorizado:+MXN;T Tasa de mantenimiento:%',mul],
 ['Consumo proyectado','Cp = promedio × período futuro','kg','C Consumo medio:+kg/día;T Horizonte:día',mul],
 ['Participación ABC','participación% = valor anual individual / total × 100','%','V Valor anual de la referencia:+MXN;T Valor anual total:MXN',pct,'percentage']
]],[381,[
 ['Costo por minuto de máquina','C = costo por hora / 60','MXN/min','C Tarifa horaria:+MXN/h',c=>c/60],
 ['Costo de máquina por orden','C = tiempo × tarifa','MXN','T Tiempo de máquina:+min;C Tarifa:+MXN/min',mul],
 ['Costo de mano de obra','C = horas-hombre × tarifa','MXN','HH Horas-hombre:+h;C Tarifa:+MXN/h',mul],
 ['Costo de material','C = cantidad × costo unitario','MXN','Q Cantidad consumida:+kg;C Costo unitario:+MXN/kg',mul],
 ['Costo de tinta','C = kg consumidos × precio por kg','MXN','M Masa consumida:+kg;C Precio unitario:+MXN/kg',mul],
 ['Costo de placa por metro','C = costo de placa / vida estimada','MXN/m','C Costo de placa:+MXN;V Vida estimada:m',div],
 ['Costo de suaje por metro','C = costo de suaje / vida estimada','MXN/m','C Costo de suaje:+MXN;V Vida estimada:m',div],
 ['Costo de preparación','C = tiempo de preparación × tarifa','MXN','T Tiempo de preparación:+min;C Tarifa:+MXN/min',mul],
 ['Costo de paro','C = tiempo detenido × costo por minuto','MXN','T Tiempo detenido:+min;C Tarifa:+MXN/min',mul],
 ['Costo total de producción','CT = materiales + mano de obra + máquina + consumibles + indirectos','MXN','M Materiales:+MXN;MO Mano de obra:+MXN;MQ Máquina:+MXN;C Consumibles:+MXN;I Indirectos aún no incluidos:+MXN',(...v)=>sum(v)],
 ['Costo por etiqueta','Ce = costo total / etiquetas buenas','MXN/etiqueta','C Costo total:+MXN;E Etiquetas buenas:#',div],
 ['Costo por millar','Cm = costo total / millares buenos','MXN/millar','C Costo total:+MXN;Q Millares buenos:',div],
 ['Costo por metro producido','C = costo total / metros buenos','MXN/m','C Costo total:+MXN;M Metros buenos:m',div],
 ['Margen bruto','M% = (ventas − costo de ventas) / ventas × 100','%','V Ventas:MXN;C Costo de ventas:+MXN',(s,c)=>pct(s-c,s)],
 ['Utilidad','U = ingresos − costos totales','MXN','I Ingresos:+MXN;C Costos totales:+MXN',sub],
 ['Punto de equilibrio','Q = costos fijos / (precio unitario − costo variable)','unidades','F Costos fijos:+MXN;P Precio unitario:MXN;V Costo variable unitario:+MXN',(f,p,v)=>p>v?f/(p-v):NaN],
 ['Retorno de inversión','ROI% = beneficio neto / inversión × 100','%','B Beneficio neto:~MXN;I Inversión:MXN',pct],
 ['Recuperación de inversión','PRI = inversión / ahorro periódico','períodos','I Inversión:+MXN;A Ahorro por período:MXN',div],
 ['Costo de mala calidad','C = scrap + retrabajo + devoluciones + garantías + fallas','MXN','S Scrap:+MXN;R Retrabajo:+MXN;D Devoluciones:+MXN;G Garantías:+MXN;F Otras fallas:+MXN',(...v)=>sum(v)],
 ['Variación de costo','ΔC = real − estándar','MXN','R Costo real:+MXN;E Costo estándar:+MXN',sub]
]],[401,[
 ['MTBF','MTBF = tiempo operativo / número de fallas','h','T Tiempo operativo:h;N Fallas:#',div],
 ['MTTR','MTTR = tiempo total de reparación / reparaciones','h','T Tiempo total de reparación:+h;N Reparaciones:#',div],
 ['Disponibilidad inherente','A = MTBF / (MTBF + MTTR) × 100','%','B MTBF:h;R MTTR:+h',(b,r)=>pct(b,b+r)],
 ['Tasa de fallas','λ = número de fallas / tiempo operativo','fallas/h','N Fallas:+;T Tiempo operativo:h',div],
 ['Confiabilidad exponencial','R(t) = e^(−λt), tasa constante','fracción','λ Tasa constante:+fallas/h;T Horizonte:+h',(l,t)=>Math.exp(-l*t)],
 ['Cumplimiento preventivo','C% = mantenimientos puntuales / programados × 100','%','P Mantenimientos a tiempo:+;T Mantenimientos programados:#',pct,'percentage'],
 ['Mantenimiento correctivo','C% = horas correctivas / totales × 100','%','H Horas correctivas:+h;T Horas de mantenimiento:h',pct,'percentage'],
 ['Costo de mantenimiento','Cm = refacciones + mano de obra + servicios','MXN','R Refacciones:+MXN;M Mano de obra:+MXN;S Servicios:+MXN',(...v)=>sum(v)],
 ['Metros acumulados de herramienta','Ma = Σmetros de producciones','m','M Metros de cada producción:*m',sum],
 ['Vida útil restante estimada','Vr = vida prevista − uso acumulado','m','V Vida prevista:m;M Metros acumulados:+m',sub],
 ['Tiempo hasta próximo mantenimiento','T = intervalo − uso acumulado','h','I Intervalo de mantenimiento:h;U Uso acumulado:+h',sub],
 ['Reducción de fallas','R% = (anterior − nueva) / anterior × 100','%','A Fallas anteriores:#;N Fallas nuevas:+',reduction]
]],[413,[
 ['Probabilidad simple','P(A) = favorables / posibles','fracción','F Casos favorables:+;P Casos equiprobables posibles:#',div,'fraction'],
 ['Complemento','P(Ac) = 1 − P(A)','fracción','P Probabilidad de A:%',p=>1-p],
 ['Unión','P(A∪B) = P(A) + P(B) − P(A∩B)','fracción','A Probabilidad de A:%;B Probabilidad de B:%;I Probabilidad de intersección:%',(a,b,i)=>i<=Math.min(a,b)?a+b-i:NaN,'fraction'],
 ['Probabilidad condicional','P(A|B) = P(A∩B) / P(B)','fracción','I Probabilidad de intersección:%;B Probabilidad de B:%',div,'fraction'],
 ['Eventos independientes','P(A∩B) = P(A) × P(B)','fracción','A Probabilidad de A:%;B Probabilidad de B:%',mul],
 ['Teorema de Bayes','P(A|B) = P(B|A) × P(A) / P(B)','fracción','BA Probabilidad de B dado A:%;A Probabilidad de A:%;B Probabilidad de B:%',ratio,'fraction'],
 ['Distribución binomial','P(X=k) = C(n,k) p^k (1−p)^(n−k)','fracción','n Ensayos:#;k Éxitos:+;p Probabilidad de éxito:%',(n,k,p)=>choose(n,k)*p**k*(1-p)**(n-k),'fraction'],
 ['Distribución de Poisson','P(X=k) = e^(−λ) λ^k / k!','fracción','λ Media esperada:+;k Eventos:+',(l,k)=>{if(!Number.isInteger(k)||k>100000)throw Error('Captura un entero entre 0 y 100000.');if(!l)return k===0?1:0;let logFactorial=0;for(let i=2;i<=k;i++)logFactorial+=Math.log(i);return Math.exp(-l+k*Math.log(l)-logFactorial);},'fraction'],
 ['Valor esperado','E(X) = ΣXi × Pi','unidad de entrada','X Resultados:*~;P Probabilidades:*%',(x,p)=>Math.abs(sum(p)-1)<1e-8?dot(x,p):NaN],
 ['Combinaciones','C(n,r) = n! / (r!(n−r)!)','combinaciones','n Elementos:#;r Selección:+',choose],
 ['Permutaciones','P(n,r) = n! / (n−r)!','permutaciones','n Elementos:#;r Selección:+',(n,r)=>{if(!Number.isInteger(r)||r>n)throw Error('La selección debe ser un entero entre cero y el total.');let value=1;for(let i=0;i<r;i++){value*=n-i;if(!Number.isFinite(value))break;}return value;}],
 ['Variación porcentual','V% = (final − inicial) / inicial × 100','%','I Valor inicial:~;F Valor final:~',change],
 ['Regla de tres','X = B × C / A','unidad de entrada','B Segundo término:~;C Tercer término:~;A Primer término:~',ratio],
 ['Teorema de Pitágoras','c = √(a² + b²)','mm','a Primer cateto:mm;b Segundo cateto:mm',Math.hypot],
 ['Pendiente','m = (Y2 − Y1) / (X2 − X1)','×','X1 Primera X:~;Y1 Primera Y:~;X2 Segunda X:~;Y2 Segunda Y:~',(a,b,c,d)=>(d-b)/(c-a)],
 ['Interpolación lineal','Y = Y1 + (X−X1)(Y2−Y1)/(X2−X1)','unidad de entrada','X1 Primera X:~;Y1 Primera Y:~;X2 Segunda X:~;Y2 Segunda Y:~;X X a interpolar:~',(a,b,c,d,x)=>x>=Math.min(a,c)&&x<=Math.max(a,c)?b+(x-a)*(d-b)/(c-a):NaN]
]],[429,[
 ['Pulgadas a milímetros','mm = in × 25.4','mm','L Longitud:~in',n=>n*25.4],
 ['Milímetros a pulgadas','in = mm / 25.4','in','L Longitud:~mm',n=>n/25.4],
 ['Milímetros a micras','µm = mm × 1000','µm','L Longitud:~mm',n=>n*1000],
 ['Micras a milímetros','mm = µm / 1000','mm','L Longitud:~µm',n=>n/1000],
 ['Metros a milímetros','mm = m × 1000','mm','L Longitud:~m',n=>n*1000],
 ['Horas a minutos','min = h × 60','min','T Tiempo:~h',n=>n*60],
 ['Minutos a segundos','s = min × 60','s','T Tiempo:~min',n=>n*60],
 ['Kilogramos a gramos','g = kg × 1000','g','M Masa:~kg',n=>n*1000],
 ['Libras a kilogramos','kg = lb × 0.45359237','kg','M Masa:~lb',n=>n*.45359237],
 ['PSI a bar','bar = PSI × 0.0689476','bar','P Presión:~psi',n=>n*.0689476],
 ['Bar a pascales','Pa = bar × 100000','Pa','P Presión:~bar',n=>n*100000],
 ['Centipoise a Pa·s','Pa·s = cP × 0.001','Pa·s','μ Viscosidad dinámica:+cP',n=>n*.001],
 ['Centistokes a m²/s','m²/s = cSt × 0.000001','m²/s','ν Viscosidad cinemática:+cSt',n=>n*1e-6],
 ['Celsius a Fahrenheit','°F = °C × 1.8 + 32','°F','T Temperatura:~°C',n=>n>=-273.15?n*1.8+32:NaN],
 ['Celsius a Kelvin','K = °C + 273.15','K','T Temperatura:~°C',n=>n+273.15,'nonnegative'],
 ['LPI a líneas por cm','LPC = LPI / 2.54','líneas/cm','LPI Lineatura:+LPI',n=>n/2.54],
 ['Newton a kilogramo-fuerza','kgf = N / 9.80665','kgf','F Fuerza:~N',n=>n/9.80665],
 ['Pies por minuto a metros por minuto','m/min = ft/min × 0.3048','m/min','V Velocidad:~ft/min',n=>n*.3048]
]]);

const dimensions = [
 {mm:1,µm:.001,cm:10,m:1000,in:25.4,ft:304.8},
 {'µm²':1,'mm²':1e6,'cm²':1e8,'m²':1e12,'in²':645160000},
 {g:1,kg:1000,lb:453.59237,oz:28.349523125},
 {'cm³':1,mL:1,L:1000,'in³':16.387064},
 {s:1,min:60,h:3600,día:86400},
 {'m/min':1,'m/s':60,'ft/min':.3048},
 {Pa:1,kPa:1000,bar:100000,psi:6894.757293168},
 {'Pa·s':1,cP:.001},
 {'m²/s':1,cSt:.000001},
 {'g/cm³':1,'kg/m³':.001,'lb/ft³':.01601846337396},
 {'°':1,rad:180/PI},
 {N:1,kgf:9.80665,lbf:4.44822161526},
 {W:1,kW:1000},
 {'MXN/min':1,'MXN/h':1/60},
 {'MXN/kg':1,'MXN/lb':1/.45359237},
 {LPI:1,'líneas/cm':2.54}
];
export const engineeringUnits = (unit,mode) => mode==='%'?['%','fracción']:Object.keys(dimensions.find(set=>Object.hasOwn(set,unit))||{[unit]:1});
const formatGroups = new Map();
export const engineeringFormulas=groups.flatMap(([start,rows])=>rows.map(([title,expression,unit,spec,compute,rule],index)=>{
 const id=start+index,category=limits.findIndex(last=>id<=last);
 const fields=spec?spec.split(';').map(entry=>{
  const [label,type='']=entry.split(':');
  const list=type.startsWith('*'),rest=list?type.slice(1):type;
  const mode=/^[~+#%]/.test(rest)?rest[0]:'';
  const unit=mode==='%'?'fracción':rest.slice(mode?1:0);
  return {label,unit,mode,list};
 }):[];
 const note=notes[category]||'';
 const definition={id,category,title,expression,unit,fields,compute,rule,note};
 formatGroups.set(id,definition);
 return definition;
}));
export const engineeringFormula = id=>formatGroups.get(Number(id));

function numeric(value){
 const raw=String(value).trim();
 if(!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(raw))throw Error('Captura un número válido en cada campo.');
 const n=Number(raw.replace(',','.'));
 if(!Number.isFinite(n)||Math.abs(n)>1e15)throw Error('El valor está fuera del rango admitido.');
 return n;
}
export function convertEngineeringUnit(value,from,to){
 if(from===to)return value;
 const dimension=dimensions.find(set=>Object.hasOwn(set,from)&&Object.hasOwn(set,to));
 if(!dimension)throw Error('Las unidades seleccionadas son incompatibles.');
 return value*dimension[from]/dimension[to];
}
export function calculateEngineering(id,entries=[]){
 const formula=engineeringFormula(id);
 if(!formula||entries.length!==formula.fields.length)throw Error('Completa los datos de la calculadora.');
 const values=formula.fields.map((field,index)=>{
  const {value,unit}=entries[index];
  if(field.unit==='fecha'){
   if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?$/.test(value))throw Error('Captura una fecha y una hora.');
   const timestamp=Date.parse(value);
   if(!Number.isFinite(timestamp))throw Error('La fecha no es válida.');
   return timestamp;
  }
  if(!engineeringUnits(field.unit,field.mode).includes(unit))throw Error('Selecciona una unidad válida.');
  const convert=raw=>{
   const n=numeric(raw);
   const normalized=field.mode==='%'?(unit==='%'?n/100:n):convertEngineeringUnit(n,unit,field.unit);
   if(field.mode==='#'&&(!Number.isInteger(normalized)||normalized<1||normalized>100000))throw Error(field.label+' debe ser un entero entre 1 y 100000.');
   if(field.mode==='%'&&(normalized<0||normalized>1))throw Error(field.label+' debe estar entre 0 y 100 %.');
   if(field.mode!=='~'&&normalized<0)throw Error(field.label+' debe ser positivo o cero.');
   if(!field.mode&&!field.list&&normalized===0)throw Error(field.label+' debe ser mayor que cero.');
   return normalized;
  };
  if(!field.list)return convert(value);
  const items=String(value).trim().split(/[;\s]+/);
  if(items.length>1000)throw Error('Captura como máximo 1000 observaciones por serie.');
  return items.map(convert);
 });
 const result=formula.compute(...values);
 const valid=value=>typeof value==='string'||(Number.isFinite(value)&&
  (formula.rule!=='positive'||value>0)&&(formula.rule!=='nonnegative'||value>=0)&&
  (formula.rule!=='percentage'||value>=0&&value<=100+1e-9)&&(formula.rule!=='fraction'||value>=0&&value<=1+1e-12));
 if(!(Array.isArray(result)?result.length&&result.every(valid):valid(result)))throw Error('Estos datos no permiten un resultado válido. Revisa las magnitudes y los denominadores.');
 return result;
}
