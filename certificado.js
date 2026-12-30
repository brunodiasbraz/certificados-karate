// Desenha o certificado em um canvas. As medidas usam o tamanho da arte original.
const LARGURA = 2071;
const ALTURA = 1556;

const MODELOS = {
  shotokan: { nome: 'Shotokan', fundo: 'assets/fundo-shotokan.png' },
  karate: { nome: 'Karate', fundo: 'assets/fundo-karate.png', textoFaixa: 'KARATE' },
};

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho',
  'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

// Centro e altura da linha de assinatura, conforme a quantidade de professores.
const ASSINATURAS = {
  1: [[1196, 1240]],
  2: [[850, 1240], [1542, 1240]],
  3: [[598, 1310], [1196, 1240], [1795, 1310]],
  4: [[598, 1310], [1007, 1240], [1401, 1240], [1795, 1310]],
};

// De 5 a 8 professores, as assinaturas vão em duas fileiras.
const MAX_PROFESSORES = 8;
const COLUNAS = { 2: [850, 1542], 3: [598, 1196, 1795], 4: [598, 1007, 1401, 1795] };
function posicoesAssinaturas(n) {
  if (n <= 4) return ASSINATURAS[n] ?? [];
  const cima = Math.ceil(n / 2);
  return [...COLUNAS[cima].map((x) => [x, 1130]), ...COLUNAS[n - cima].map((x) => [x, 1345])];
}

const CENTRO_TEXTO = 1178;
const LARGURA_TEXTO = 1365;
const espacos = (n) => '_'.repeat(n);

function carregarImagem(src) {
  return new Promise((ok, erro) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => erro(new Error('Não foi possível carregar ' + src));
    img.src = src;
  });
}

const recursos = {};
async function carregarRecursos() {
  await Promise.all([
    ...Object.entries(MODELOS).map(async ([id, m]) => { recursos[id] = await carregarImagem(m.fundo); }),
    document.fonts.load('400 46px "Barlow Semi Condensed"', 'ação'),
    document.fonts.load('500 20px "Barlow Semi Condensed"', 'ação'),
    document.fonts.load('400 100px "Bebas Neue"', 'KARATE'),
  ]);
}

function quebrarLinhas(ctx, texto, largura) {
  const linhas = [];
  let atual = '';
  for (const palavra of texto.split(/ +/)) {
    const tentativa = atual ? atual + ' ' + palavra : palavra;
    if (atual && ctx.measureText(tentativa).width > largura) {
      linhas.push(atual);
      atual = palavra;
    } else atual = tentativa;
  }
  linhas.push(atual);
  return linhas;
}

function textoData(cidade, data) {
  const local = cidade.trim() || espacos(20);
  if (!data) return `${local}, ${espacos(3)} de ${espacos(12)} de ${espacos(5)}`;
  // Lê as partes direto do texto: new Date('AAAA-MM-DD') mudaria o dia no Brasil.
  const [ano, mes, dia] = data.split('-');
  return `${local}, ${dia} de ${MESES[Number(mes) - 1]} de ${ano}`;
}

function desenharCertificado(canvas, dados, escala) {
  canvas.width = Math.round(LARGURA * escala);
  canvas.height = Math.round(ALTURA * escala);
  const ctx = canvas.getContext('2d');
  ctx.scale(escala, escala);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(recursos[dados.modelo], 0, 0, LARGURA, ALTURA);

  const { textoFaixa } = MODELOS[dados.modelo];
  ctx.textAlign = 'center';
  if (textoFaixa) {
    ctx.save();
    ctx.translate(162, 965);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#fff';
    ctx.font = '400 150px "Bebas Neue"';
    ctx.textBaseline = 'middle';
    ctx.fillText(textoFaixa, 0, 8);
    ctx.restore();
  }

  ctx.fillStyle = '#000';
  ctx.textBaseline = 'alphabetic';
  const paragrafos = [
    `Conferimos a ${dados.nome.trim() || espacos(38)} a graduação para a faixa ` +
    `${dados.faixa.trim() || espacos(12)}, ${dados.grau ? dados.grau + 'º' : espacos(3)} ${dados.tipoGrau}, ` +
    'em vista à provação obtida nos exames de capacidades técnicas e disciplina.',
    'Outrossim, é necessário que continue intensificando o estudo e a prática da ' +
    'arte de Karatê-Dô, aprimorando-se cada vez mais.',
  ];

  // Nomes muito longos diminuem a letra até o texto caber acima da data.
  let tamanho = 45.5;
  let blocos;
  for (;; tamanho -= 1) {
    ctx.font = `400 ${tamanho}px "Barlow Semi Condensed"`;
    blocos = paragrafos.map((p) => quebrarLinhas(ctx, p, LARGURA_TEXTO));
    if (blocos.flat().length <= 5 || tamanho < 34) break;
  }
  const altura = tamanho * 1.21;
  let y = 692;
  for (const bloco of blocos) {
    for (const linha of bloco) {
      escreverLinha(ctx, linha, y);
      y += altura;
    }
    y += 24;
  }
  ctx.font = '400 45.5px "Barlow Semi Condensed"';
  escreverLinha(ctx, textoData(dados.cidade, dados.data), 1042);

  const professores = dados.professores.slice(0, MAX_PROFESSORES);
  const posicoes = posicoesAssinaturas(professores.length);
  const maxLinhas = professores.length > 4 ? 5 : 7;
  professores.forEach((prof, i) => {
    const [x, linhaY] = posicoes[i];
    ctx.fillRect(x - 182.5, linhaY, 365, 1.6);
    ctx.font = '500 20px "Barlow Semi Condensed"';
    [prof.nome, ...prof.linhas.split('\n')].map((l) => l.trim()).filter(Boolean).slice(0, maxLinhas)
      .forEach((texto, n) => escreverEspacado(ctx, texto, x, linhaY + 43 + n * 24, 2.3, 385));
  });
}

// Texto centralizado; sequências de "_" viram uma linha contínua.
function escreverLinha(ctx, texto, y) {
  const largura = ctx.measureText(texto).width;
  const reducao = Math.min(1, LARGURA_TEXTO / largura);
  ctx.save();
  ctx.translate(CENTRO_TEXTO - (largura * reducao) / 2, y);
  ctx.scale(reducao, 1);
  ctx.textAlign = 'left';
  let x = 0;
  for (const parte of texto.split(/(_{3,})/)) {
    const w = ctx.measureText(parte).width;
    if (parte.startsWith('___')) ctx.fillRect(x, 1, w, 1.6);
    else ctx.fillText(parte, x, 0);
    x += w;
  }
  ctx.restore();
}

// Espaçamento entre letras feito à mão: ctx.letterSpacing não existe em Safari antigo.
function escreverEspacado(ctx, texto, centro, y, espaco, maximo) {
  const letras = [...texto];
  const medir = (e) => letras.reduce((s, l) => s + ctx.measureText(l).width, 0) + e * (letras.length - 1);
  let total = medir(espaco);
  if (total > maximo) { espaco = 0.3; total = medir(espaco); }
  const reducao = Math.min(1, maximo / total);
  ctx.save();
  ctx.translate(centro - (total * reducao) / 2, y);
  ctx.scale(reducao, 1);
  ctx.textAlign = 'left';
  let x = 0;
  for (const letra of letras) {
    ctx.fillText(letra, x, 0);
    x += ctx.measureText(letra).width + espaco;
  }
  ctx.restore();
}

function gerarPdf(dados) {
  const canvas = document.createElement('canvas');
  desenharCertificado(canvas, dados, 2);
  const altura = 210;
  const largura = altura * LARGURA / ALTURA;
  const pdf = new jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: [largura, altura] });
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, largura, altura);
  canvas.width = canvas.height = 0; // libera memória no celular
  return pdf.output('blob');
}
