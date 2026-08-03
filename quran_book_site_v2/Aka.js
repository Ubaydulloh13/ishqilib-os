// Language translations
const translations = {
    uz: {
        search: "Sura nomini qidiring...",
        selectSurah: "Sura tanlang",
        soundBtn: "Ovoz ijro etish",
        translation: "Tarjima",
        error: "Xato yuz berdi",
        errorLoadingAudio: "Ovoz yuklanmadi"
    },
    ru: {
        search: "Поиск суры...",
        selectSurah: "Выберите суру",
        soundBtn: "Воспроизвести",
        translation: "Перевод",
        error: "Произошла ошибка",
        errorLoadingAudio: "Аудио не загружено"
    },
    en: {
        search: "Search sura...",
        selectSurah: "Select a sura",
        soundBtn: "Play Audio",
        translation: "Translation",
        error: "Error occurred",
        errorLoadingAudio: "Audio failed to load"
    }
};

document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('search');
    const surahList = document.getElementById('surah-list');
    const surahTitle = document.getElementById('surah-title');
    const ayahsDiv = document.getElementById('ayahs');
    const langButtons = document.querySelectorAll('.lang-btn');

    let surahs = [];
    let currentSurah = null;
    let currentLanguage = localStorage.getItem('language') || 'uz';

    // Initialize language
    initializeLanguage();

    // Language switcher
    langButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            currentLanguage = btn.dataset.lang;
            localStorage.setItem('language', currentLanguage);
            
            langButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            // Update UI text
            updateLanguageUI();
            
            // Reload translations if needed
            if (currentSurah) {
                loadSurah(currentSurah);
            }
        });
    });

    function initializeLanguage() {
        const activeBtn = document.querySelector(`[data-lang="${currentLanguage}"]`);
        if (activeBtn) {
            activeBtn.classList.add('active');
        }
        updateLanguageUI();
    }

    function updateLanguageUI() {
        const t = translations[currentLanguage];
        searchInput.placeholder = t.search;
        document.documentElement.lang = currentLanguage;
        if (surahTitle.textContent === translations.uz.selectSurah || 
            surahTitle.textContent === translations.ru.selectSurah ||
            surahTitle.textContent === translations.en.selectSurah) {
            surahTitle.textContent = t.selectSurah;
        }
    }

    // Get current translation
    function t(key) {
        return translations[currentLanguage][key] || translations.uz[key];
    }

    // Fetch all surahs
    fetch('https://api.alquran.cloud/v1/surah')
        .then(response => response.json())
        .then(data => {
            surahs = data.data;
            displaySurahList(surahs);
        })
        .catch(error => {
            console.error('Error fetching surahs:', error);
            surahList.innerHTML = `<p style="color: red; padding: 20px;">⚠️ ${t('error')}</p>`;
        });

    // Display surah list with better styling
    function displaySurahList(list) {
        surahList.innerHTML = '<ul>' + list.map(surah => 
            `<li data-number="${surah.number}" title="${surah.englishNameTranslation}">
                <span class="surah-number" style="font-weight: bold; color: #3498db;">${surah.number}.</span>
                <span class="surah-name">${surah.englishName}</span>
                <span class="surah-ar" style="font-size: 12px; opacity: 0.7; display: block; margin-top: 4px;">${surah.name}</span>
            </li>`
        ).join('') + '</ul>';

        // Add event listeners
        document.querySelectorAll('#surah-list li').forEach(li => {
            li.addEventListener('click', () => {
                // Remove active class from all items
                document.querySelectorAll('#surah-list li').forEach(item => {
                    item.classList.remove('active');
                });
                // Add active class to clicked item
                li.classList.add('active');
                
                const number = li.dataset.number;
                loadSurah(number);
            });
        });
    }

    // Search functionality
    searchInput.addEventListener('input', () => {
        const query = searchInput.value.toLowerCase();
        const filtered = surahs.filter(surah => 
            surah.englishName.toLowerCase().includes(query) || 
            surah.name.includes(query) ||
            surah.number.toString().includes(query)
        );
        displaySurahList(filtered);
    });

    // Load surah with translation
    function loadSurah(number) {
        currentSurah = number;
        
        // Fetch Arabic text
        fetch(`https://api.alquran.cloud/v1/surah/${number}`)
            .then(response => response.json())
            .then(data => {
                const surah = data.data;
                surahTitle.textContent = `${surah.number}. ${surah.englishName} (${surah.name})`;
                
                // Get translation based on language
                getTranslation(number).then(translations => {
                    displayAyahs(surah.ayahs, translations);
                    addNavigation();
                });
            })
            .catch(error => {
                console.error('Sura yuklanishda xato:', error);
                ayahsDiv.innerHTML = `<p style="color: red; padding: 20px;">⚠️ ${t('error')}</p>`;
            });
    }

    // Get translation ma'lumotlari
    function getTranslation(surahNumber) {
        const translationMap = {
            uz: ['uz.shodiy', 'uz.orifkhon'],
            ru: ['ru.kuliyev', 'ru.osmanov'],
            en: ['en.asad', 'en.sahih']
        };
        
        const editions = translationMap[currentLanguage] || ['en.asad'];
        
        return new Promise((resolve) => {
            tryFetchTranslation(surahNumber, editions, 0, resolve);
        });
    }

    function tryFetchTranslation(surahNumber, editions, index, callback) {
        if (index >= editions.length) {
            console.warn('Tarjima topilmadi, faqat arab til ko\'rsatiladi');
            callback([]);
            return;
        }

        const edition = editions[index];
        console.log(`${edition} sinab ko\'rilmoqda...`);
        
        fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}/editions/${edition}`)
            .then(r => r.json())
            .then(data => {
                if (data.code === 200 && data.data && data.data.ayahs && data.data.ayahs.length > 0) {
                    console.log(`✅ Tarjima topildi: ${edition}`);
                    callback(data.data.ayahs);
                } else {
                    throw new Error('Ma\'lumot yok');
                }
            })
            .catch(err => {
                console.warn(`❌ ${edition} ishlamadi:`, err.message);
                tryFetchTranslation(surahNumber, editions, index + 1, callback);
            });
    }

    // Display ayahs with translations
    function displayAyahs(ayahs, translations = []) {
        console.log(`Ayatlar ko'rsatilmoqda: ${ayahs.length} ta, tarjimalar: ${translations.length} ta`);
        
        ayahsDiv.innerHTML = ayahs.map((ayah, index) => {
            const translation = translations[index];
            let translationHTML = '';
            
            if (translation && translation.text && translation.text.trim()) {
                translationHTML = `<p style="margin-top: 12px; margin-bottom: 15px; font-size: 14px; line-height: 1.8; color: #2c3e50; direction: ltr; text-align: left; padding: 12px; background: linear-gradient(135deg, rgba(52, 152, 219, 0.08) 0%, rgba(52, 152, 219, 0.03) 100%); border-radius: 6px; border-left: 4px solid #3498db; font-weight: 500;">
                    ${translation.text}
                </p>`;
            }
            
            return `
                <div class="ayah">
                    <div style="display: flex; align-items: baseline; justify-content: flex-end; direction: rtl; gap: 10px;">
                        <span class="ayah-number">${ayah.numberInSurah}</span>
                        <div class="ayah-text">${ayah.text}</div>
                    </div>
                    ${translationHTML}
                    <button class="audio-btn" data-audio="https://cdn.islamic.network/quran/audio/128/ar.alafasy/${ayah.number}.mp3">
                        <i class="fas fa-play-circle"></i> ${t('soundBtn')}
                    </button>
                </div>
            `;
        }).join('');

        // Add audio event listeners
        document.querySelectorAll('.audio-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const audioUrl = btn.dataset.audio;
                playAudio(audioUrl, btn);
            });
        });
    }

    // Enhanced audio playback
    function playAudio(url, button) {
        const originalText = button.innerHTML;
        button.disabled = true;
        
        try {
            const audio = new Audio(url);
            
            button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Yoʻnamotda...';
            
            audio.addEventListener('canplaythrough', () => {
                button.innerHTML = '<i class="fas fa-pause-circle"></i> Toxtash';
                audio.play().catch(e => {
                    console.error('Audio play failed:', e);
                    button.innerHTML = originalText;
                    button.disabled = false;
                    alert(`⚠️ ${t('errorLoadingAudio')}: ${e.message}`);
                });
            });
            
            audio.addEventListener('ended', () => {
                button.innerHTML = originalText;
                button.disabled = false;
            });
            
            audio.addEventListener('error', (e) => {
                console.error('Audio load error:', e);
                button.innerHTML = originalText;
                button.disabled = false;
                alert(`⚠️ ${t('errorLoadingAudio')}`);
            });
            
            audio.load();
        } catch (e) {
            console.error('Audio creation error:', e);
            button.innerHTML = originalText;
            button.disabled = false;
            alert(`⚠️ ${t('error')}: ${e.message}`);
        }
    }

    // Navigation between surahs
    function addNavigation() {
        const currentNumber = parseInt(currentSurah);
        const hasPrev = currentNumber > 1;
        const hasNext = currentNumber < 114;
        
        let navHTML = '<div style="display: flex; gap: 10px; margin-top: 30px; justify-content: center; padding-top: 20px; border-top: 2px solid #ecf0f1;">';
        
        if (hasPrev) {
            navHTML += `
                <button class="audio-btn" style="background: linear-gradient(135deg, #27ae60 0%, #229954 100%); box-shadow: 0 4px 12px rgba(39, 174, 96, 0.3);">
                    <i class="fas fa-arrow-left"></i> Oldingi
                </button>
            `;
        }
        
        if (hasNext) {
            navHTML += `
                <button class="audio-btn" style="background: linear-gradient(135deg, #27ae60 0%, #229954 100%); box-shadow: 0 4px 12px rgba(39, 174, 96, 0.3);">
                    Keyingi <i class="fas fa-arrow-right"></i>
                </button>
            `;
        }
        
        navHTML += '</div>';
        
        // Append navigation to ayahs div
        if (hasPrev || hasNext) {
            const navDiv = document.createElement('div');
            navDiv.innerHTML = navHTML;
            ayahsDiv.appendChild(navDiv);
            
            // Add event listeners to navigation buttons
            const buttons = navDiv.querySelectorAll('button');
            if (hasPrev && buttons[0]) {
                buttons[0].addEventListener('click', () => {
                    if (currentNumber > 1) loadSurah(currentNumber - 1);
                });
            }
            if (hasNext && buttons[hasPrev ? 1 : 0]) {
                buttons[hasPrev ? 1 : 0].addEventListener('click', () => {
                    if (currentNumber < 114) loadSurah(currentNumber + 1);
                });
            }
        }
    }
});

