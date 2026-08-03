const state = {
  surahs: [],
  currentSurahIndex: 0,
  currentTranslation: [],
  currentArabic: null,
  pageChunks: [],
  currentSpreadStart: 0,
  isAnimating: false,
};

const openBookBtn = document.getElementById('openBookBtn');
const bookIntro = document.getElementById('bookIntro');
const readerSection = document.getElementById('readerSection');
const bookSurahList = document.getElementById('bookSurahList');
const bookSearch = document.getElementById('bookSearch');
const leftPageContent = document.getElementById('leftPageContent');
const rightPageContent = document.getElementById('rightPageContent');
const pageIndicator = document.getElementById('pageIndicator');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const leftPage = document.querySelector('.left-page');
const rightPage = document.querySelector('.right-page');
const bookOpenView = document.querySelector('.book-open-view');

openBookBtn.addEventListener('click', async () => {
  bookIntro.classList.add('hidden');
  readerSection.classList.remove('hidden');

  if (!state.surahs.length) {
    await loadSurahList();
    await openSurah(1);
  }
});

bookSearch.addEventListener('input', () => {
  renderSurahList(filterByCurrentSearch());
});

prevBtn.addEventListener('click', async () => {
  if (state.isAnimating) return;

  if (state.currentSpreadStart > 0) {
    await animatePageTurn('prev', () => {
      state.currentSpreadStart = Math.max(0, state.currentSpreadStart - 2);
      renderCurrentSpread();
    });
    return;
  }

  if (state.currentSurahIndex > 0) {
    await openSurah(state.currentSurahIndex, { goToLastSpread: true, animateDirection: 'prev' });
  }
});

nextBtn.addEventListener('click', async () => {
  if (state.isAnimating) return;

  if (state.currentSpreadStart + 2 < state.pageChunks.length) {
    await animatePageTurn('next', () => {
      state.currentSpreadStart += 2;
      renderCurrentSpread();
    });
    return;
  }

  if (state.currentSurahIndex < state.surahs.length - 1) {
    await openSurah(state.currentSurahIndex + 2, { animateDirection: 'next' });
  }
});

async function loadSurahList() {
  bookSurahList.innerHTML = '<div class="loading-state">Suralar yuklanmoqda...</div>';
  const res = await fetch('https://api.alquran.cloud/v1/surah');
  const data = await res.json();
  state.surahs = data.data || [];
  renderSurahList(state.surahs);
}

function renderSurahList(list) {
  bookSurahList.innerHTML = list.map(surah => `
    <div class="surah-item ${surah.number - 1 === state.currentSurahIndex ? 'active' : ''}" data-number="${surah.number}">
      <strong>${surah.number}. ${surah.englishName}</strong>
      <small>${surah.name}</small>
    </div>
  `).join('');

  document.querySelectorAll('.surah-item').forEach(item => {
    item.addEventListener('click', () => openSurah(Number(item.dataset.number)));
  });
}

async function openSurah(number, options = {}) {
  const { goToLastSpread = false, animateDirection = null } = options;

  if (state.isAnimating) return;

  state.currentSurahIndex = number - 1;
  leftPageContent.innerHTML = '<div class="loading-state">Sura ochilmoqda...</div>';
  rightPageContent.innerHTML = '<div class="loading-state">Matn yuklanmoqda...</div>';
  renderSurahList(filterByCurrentSearch());
  updateButtons();

  try {
    const [arabicRes, translationRes] = await Promise.all([
      fetch(`https://api.alquran.cloud/v1/surah/${number}`),
      fetch(`https://api.alquran.cloud/v1/surah/${number}/editions/uz.sodik`)
    ]);

    const arabicData = await arabicRes.json();
    let translationData;

    try {
      translationData = await translationRes.json();
    } catch (error) {
      translationData = { data: { ayahs: [] } };
    }

    state.currentArabic = arabicData.data;
    state.currentTranslation = translationData?.data?.ayahs || [];
    state.pageChunks = splitIntoPages(state.currentArabic.ayahs, state.currentTranslation, getAyahsPerPage());
    state.currentSpreadStart = goToLastSpread
      ? Math.max(0, (Math.ceil(state.pageChunks.length / 2) - 1) * 2)
      : 0;

    if (animateDirection) {
      await animatePageTurn(animateDirection, () => {
        renderCurrentSpread();
      }, true);
    } else {
      renderCurrentSpread();
    }
  } catch (error) {
    leftPageContent.innerHTML = '<div class="error-state">Sura yuklanmadi</div>';
    rightPageContent.innerHTML = '<div class="error-state">Internet yoki API xatosi bo‘lishi mumkin</div>';
  }
}

function filterByCurrentSearch() {
  const q = bookSearch.value.trim().toLowerCase();
  if (!q) return state.surahs;
  return state.surahs.filter(s =>
    s.englishName.toLowerCase().includes(q) ||
    s.name.includes(q) ||
    String(s.number).includes(q)
  );
}

function getAyahsPerPage() {
  if (window.innerWidth <= 640) return 4;
  if (window.innerWidth <= 1100) return 5;
  return 6;
}

function splitIntoPages(ayahs, translations, perPage = 6) {
  const pages = [];
  for (let i = 0; i < ayahs.length; i += perPage) {
    pages.push(ayahs.slice(i, i + perPage).map(ayah => ({
      ...ayah,
      translation: translations.find(item => item.numberInSurah === ayah.numberInSurah)?.text || ''
    })));
  }
  return pages.length ? pages : [[]];
}

function renderCurrentSpread() {
  const surah = state.currentArabic;
  if (!surah) return;

  const leftChunk = state.pageChunks[state.currentSpreadStart] || [];
  const rightChunk = state.pageChunks[state.currentSpreadStart + 1] || [];
  const spreadNumber = Math.floor(state.currentSpreadStart / 2) + 1;
  const totalSpreads = Math.ceil(state.pageChunks.length / 2);

  leftPageContent.innerHTML = createPageMarkup({
    title: surah.name,
    subtitle: `${surah.number}. ${surah.englishName}`,
    ayahs: leftChunk,
    isContinuation: state.currentSpreadStart > 0
  });

  rightPageContent.innerHTML = createPageMarkup({
    title: rightChunk.length ? 'Davomi' : 'Tugadi',
    subtitle: rightChunk.length ? (surah.englishNameTranslation || 'Suraning davomi') : 'Sura shu yoyilmada tugadi',
    ayahs: rightChunk,
    isContinuation: true,
    isEnd: !rightChunk.length
  });

  pageIndicator.textContent = `${surah.number} / 114 • Bet ${spreadNumber}/${totalSpreads}`;
  updateButtons();
}

function createPageMarkup({ title, subtitle, ayahs, isEnd = false }) {
  if (isEnd) {
    return `
      <h2 class="page-title">${title}</h2>
      <div class="page-subtitle">${subtitle}</div>
      <div class="end-note">Bu sura tugadi</div>
    `;
  }

  return `
    <h2 class="page-title">${title}</h2>
    <div class="page-subtitle">${subtitle}</div>
    ${ayahs.length ? renderAyahBlock(ayahs) : '<div class="end-note">Sahifa bo‘sh</div>'}
  `;
}

function renderAyahBlock(ayahs) {
  return ayahs.map((ayah) => `
    <div class="page-ayah">
      <div class="page-ayah-ar">${ayah.text} <span class="page-ayah-number">${ayah.numberInSurah}</span></div>
      ${ayah.translation ? `<div class="page-ayah-tr">${ayah.translation}</div>` : ''}
    </div>
  `).join('');
}

async function animatePageTurn(direction, onMidTurn, skipStartRender = false) {
  state.isAnimating = true;
  prevBtn.disabled = true;
  nextBtn.disabled = true;
  bookOpenView.classList.add('is-turning');

  const turningPage = direction === 'next' ? rightPage : leftPage;
  const restingPage = direction === 'next' ? leftPage : rightPage;
  const turnClass = direction === 'next' ? 'turn-next' : 'turn-prev';

  if (!skipStartRender) {
    turningPage.classList.add('page-lift');
  }

  await wait(40);
  turningPage.classList.add(turnClass);
  restingPage.classList.add(direction === 'next' ? 'page-under-shadow-left' : 'page-under-shadow-right');

  await wait(450);
  onMidTurn();

  await wait(120);
  turningPage.classList.remove('page-lift');
  turningPage.classList.remove(turnClass);
  restingPage.classList.remove('page-under-shadow-left', 'page-under-shadow-right');
  bookOpenView.classList.remove('is-turning');

  state.isAnimating = false;
  updateButtons();
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function updateButtons() {
  const atFirstSpread = state.currentSurahIndex === 0 && state.currentSpreadStart === 0;
  const atLastSpreadOfCurrentSurah = state.currentSpreadStart + 2 >= state.pageChunks.length;
  const atLastOverall = state.currentSurahIndex >= 113 && atLastSpreadOfCurrentSurah;

  prevBtn.disabled = state.isAnimating || atFirstSpread;
  nextBtn.disabled = state.isAnimating || atLastOverall;
}

window.addEventListener('resize', () => {
  if (!state.currentArabic) return;
  state.pageChunks = splitIntoPages(state.currentArabic.ayahs, state.currentTranslation, getAyahsPerPage());
  state.currentSpreadStart = Math.min(state.currentSpreadStart, Math.max(0, (Math.ceil(state.pageChunks.length / 2) - 1) * 2));
  renderCurrentSpread();
});
