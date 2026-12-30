const $ = (id) => document.getElementById(id);
const CHAVE = 'certificados-karate';
const KYU = { Vermelha: 5, Laranja: 4, Verde: 3, Roxa: 2, Marrom: 1 };
const FAIXAS = ['', 'Branca', 'Amarela', 'Vermelha', 'Laranja', 'Verde', 'Roxa', 'Marrom', 'Preta', 'Outra'];

let modelo = 'shotokan';
let professores = [{ nome: '', linhas: '' }];
let arquivo = null; // PDF pronto da versão atual
let espera;

function lerDados() {
  const faixa = $('faixa').value;
  return {
    modelo,
    nome: $('nome').value,
    faixa: faixa === 'Outra' ? $('outraFaixa').value : faixa,
    grau: $('grau').value,
    tipoGrau: $('tipoGrau').value,
    cidade: $('cidade').value,
    data: $('data').value,
    professores,
  };
}

function nomeArquivo(dados) {
  const nome = dados.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `Certificado${nome ? '-' + nome : ''}.pdf`;
}

function criarArquivo() {
  clearTimeout(espera);
  if (!arquivo) {
    const dados = lerDados();
    arquivo = new File([gerarPdf(dados)], nomeArquivo(dados), { type: 'application/pdf' });
  }
  return arquivo;
}

function guardar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ modelo, cidade: $('cidade').value, professores }));
  } catch { /* navegação privada: segue sem salvar */ }
}

function atualizar() {
  arquivo = null;
  $('aviso').textContent = '';
  desenharCertificado($('previa'), lerDados(), 0.75);
  guardar();
  // Deixa o PDF pronto antes do toque: o iPhone recusa o envio se ele demorar.
  clearTimeout(espera);
  espera = setTimeout(criarArquivo, 700);
}

function aplicarPreferencias(p) {
  if (!p || typeof p !== 'object') return;
  if (Object.hasOwn(MODELOS, p.modelo)) modelo = p.modelo;
  if (typeof p.cidade === 'string') $('cidade').value = p.cidade;
  if (Array.isArray(p.professores)) {
    professores = p.professores.slice(0, MAX_PROFESSORES)
      .map((x) => ({ nome: String(x?.nome ?? ''), linhas: String(x?.linhas ?? '') }));
  }
}

// Link de configuração: #config=<JSON em base64url>. O que vem depois do # não vai ao servidor.
function lerConfigDoLink() {
  const achado = location.hash.match(/^#config=([\w-]+)$/);
  if (!achado) return false;
  try {
    const bytes = Uint8Array.from(atob(achado[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    aplicarPreferencias(JSON.parse(new TextDecoder().decode(bytes)));
    history.replaceState(null, '', location.pathname + location.search);
    return true;
  } catch { return false; }
}

function montarModelos() {
  for (const [id, m] of Object.entries(MODELOS)) {
    const rotulo = document.createElement('label');
    rotulo.className = 'modelo';
    const radio = Object.assign(document.createElement('input'),
      { type: 'radio', name: 'modelo', value: id, checked: id === modelo });
    radio.addEventListener('change', () => { modelo = id; atualizar(); });
    const mini = document.createElement('canvas');
    desenharCertificado(mini, { ...lerDados(), modelo: id, nome: '', professores: [] }, 0.2);
    rotulo.append(radio, mini, m.nome);
    $('modelos').append(rotulo);
  }
}

function montarProfessores() {
  $('professores').replaceChildren(...professores.map((prof, i) => {
    const item = $('modeloProfessor').content.cloneNode(true);
    const titulo = item.querySelector('summary');
    const nomear = () => { titulo.textContent = prof.nome.trim() || `Professor ${i + 1}`; };
    nomear();
    item.querySelector('details').open = !prof.nome;
    item.querySelector('.remover').setAttribute('aria-label', `Remover professor ${i + 1}`);
    item.querySelector('.remover').addEventListener('click', () => {
      if (prof.nome && !confirm(`Remover ${prof.nome}?`)) return;
      professores.splice(i, 1);
      montarProfessores();
      atualizar();
    });
    item.querySelectorAll('[data-campo]').forEach((campo) => {
      campo.value = prof[campo.dataset.campo];
      campo.addEventListener('input', () => { prof[campo.dataset.campo] = campo.value; nomear(); });
    });
    return item;
  }));
  const cheio = professores.length >= MAX_PROFESSORES;
  $('adicionar').disabled = cheio;
  $('adicionar').textContent = cheio ? `Limite de ${MAX_PROFESSORES} professores` : 'Adicionar outro professor';
}

function baixar(f) {
  const url = URL.createObjectURL(f);
  const link = Object.assign(document.createElement('a'), { href: url, download: f.name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function enviarWhatsapp() {
  const f = criarArquivo();
  const celular = matchMedia('(pointer: coarse)').matches;
  if (celular && navigator.canShare?.({ files: [f] })) {
    try {
      await navigator.share({ files: [f] });
      return;
    } catch (erro) {
      if (erro.name === 'AbortError') return; // a pessoa desistiu
    }
  }
  baixar(f);
  const nome = $('nome').value.trim();
  const texto = nome ? `Certificado de ${nome}` : 'Certificado';
  window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
  $('aviso').textContent = 'O PDF foi baixado. No WhatsApp, escolha a conversa e anexe o arquivo ' + f.name + '.';
}

function comErro(acao) {
  return async () => {
    try { await acao(); } catch (erro) {
      console.error(erro);
      $('aviso').textContent = 'Não foi possível gerar o PDF. Recarregue a página e tente de novo.';
    }
  };
}

async function iniciar() {
  $('faixa').append(...FAIXAS.map((f) => new Option(f || 'Escolha a faixa', f)));
  const hoje = new Date();
  $('data').value = [hoje.getFullYear(), hoje.getMonth() + 1, hoje.getDate()]
    .map((n) => String(n).padStart(2, '0')).join('-');
  $('cidade').value = 'Juiz de Fora';
  try { aplicarPreferencias(JSON.parse(localStorage.getItem(CHAVE))); } catch { /* sem dados salvos */ }
  const veioDoLink = lerConfigDoLink();

  await carregarRecursos();
  montarModelos();
  montarProfessores();

  $('faixa').addEventListener('change', () => {
    const faixa = $('faixa').value;
    $('outraFaixaCampo').hidden = faixa !== 'Outra';
    $('grau').value = KYU[faixa] ?? '';
    $('tipoGrau').value = faixa === 'Preta' ? 'Dan' : 'Kyu';
    atualizar();
  });
  $('form').addEventListener('input', atualizar);
  $('form').addEventListener('submit', (e) => e.preventDefault());
  $('adicionar').addEventListener('click', () => {
    professores.push({ nome: '', linhas: '' });
    montarProfessores();
    atualizar();
    $('professores').lastElementChild.querySelector('input').focus();
  });
  $('salvar').addEventListener('click', comErro(() => baixar(criarArquivo())));
  $('whatsapp').addEventListener('click', comErro(enviarWhatsapp));
  atualizar();
  if (veioDoLink) $('aviso').textContent = 'Professores configurados neste aparelho.';
  document.body.dataset.pronto = 'sim';
}

iniciar().catch((erro) => {
  console.error(erro);
  $('aviso').textContent = 'Não foi possível carregar o certificado. Verifique a internet e recarregue a página.';
});
