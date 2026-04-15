// Main Application
const App = {
    currentUser: null,
    buttonsBound: false,

    showToast(message, type = 'success') {
        let container = document.querySelector('.toast-container');
        if (!container) {
            container = document.createElement('div');
            container.className = 'toast-container';
            document.body.appendChild(container);
        }

        const icons = { success: '✓', error: '✕', info: 'ℹ' };

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <span class="toast-icon">${icons[type] || icons.info}</span>
            <span>${message}</span>
            <button class="toast-close">&times;</button>
        `;

        container.appendChild(toast);

        const closeToast = () => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(100%)';
            setTimeout(() => toast.remove(), 200);
        };

        toast.querySelector('.toast-close').addEventListener('click', closeToast);
        setTimeout(closeToast, 4000);
    },

    init() {
        this.initTheme();
        Auth.init();
        this.bindNavigation();
    },

    initTheme() {
        const savedTheme = localStorage.getItem('edsystem_theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        this.updateThemeIcon(savedTheme);

        const themeBtn = document.getElementById('theme-toggle');
        if (themeBtn && !themeBtn.dataset.bound) {
            themeBtn.dataset.bound = 'true';
            themeBtn.addEventListener('click', () => {
                const currentTheme = document.documentElement.getAttribute('data-theme');
                const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
                document.documentElement.setAttribute('data-theme', newTheme);
                localStorage.setItem('edsystem_theme', newTheme);
                this.updateThemeIcon(newTheme);
            });
        }
    },

    updateThemeIcon(theme) {
        const icon = document.getElementById('theme-toggle');
        icon.textContent = theme === 'dark' ? '◑' : '◐';
        icon.title = theme === 'dark' ? 'Жарқын режим' : 'Қараңғы режим';
    },

    bindNavigation() {
        document.querySelectorAll('.sidebar-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const page = link.dataset.page;
                this.switchPage(page);
                
                document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
                link.classList.add('active');
            });
        });
    },

    switchPage(pageName) {
        document.querySelectorAll('.page').forEach(page => page.classList.add('hidden'));
        document.getElementById(`${pageName}-page`).classList.remove('hidden');

        if (pageName === 'radar' && !Charts.radarChart) {
            Charts.initRadarChart(this.currentUser);
        }

        if (pageName === 'progress' && !Charts.progressChart) {
            Charts.initProgressChart(this.currentUser);
        }

        if (pageName === 'analytics') {
            this.initAnalyticsPage();
        }
    },

    initAnalyticsPage() {
        if (!Charts.analyticsRadarChart) {
            Charts.initAnalyticsRadar(this.currentUser);
        }
        this.bindAIAnalyticsButton();
    },

    bindAIAnalyticsButton() {
        const btn = document.getElementById('ai-refresh-btn');
        if (!btn || btn.dataset.bound) return;
        btn.dataset.bound = 'true';

        btn.addEventListener('click', async () => {
            if (btn.classList.contains('loading')) return;

            btn.classList.add('loading');
            btn.disabled = true;

            const skeleton = document.getElementById('ai-skeleton');
            const textEl = document.getElementById('ai-typed-text');
            const cursor = document.getElementById('ai-cursor');

            if (skeleton) skeleton.classList.remove('hidden');
            if (textEl) textEl.textContent = '';
            if (textEl) textEl.classList.add('hidden');
            if (cursor) cursor.classList.remove('hidden');

            const studentData = Storage.prepareStudentData();
            const result = await Storage.getAIRecommendations(studentData);

            btn.classList.remove('loading');
            btn.disabled = false;

            if (result.success) {
                if (skeleton) skeleton.classList.add('hidden');
                if (textEl) textEl.classList.remove('hidden');
                this.typeWriter(result.recommendation, textEl, cursor);
            } else {
                if (textEl) {
                    textEl.classList.remove('hidden');
                    textEl.innerHTML = `<span style="color: #ef4444;">❌ ${result.message}</span>`;
                }
                if (cursor) cursor.classList.add('hidden');
            }
        });
    },

    typeWriter(text, element, cursor, speed = 15) {
        let i = 0;
        element.textContent = '';
        if (cursor) cursor.classList.remove('hidden');

        const type = () => {
            if (i < text.length) {
                element.textContent += text.charAt(i);
                i++;
                setTimeout(type, speed);
            } else {
                setTimeout(() => {
                    if (cursor) cursor.classList.add('hidden');
                }, 1500);
            }
        };
        type();
    },

    loadUserData() {
        this.currentUser = Storage.getCurrentUser();
        if (!this.currentUser) return;

        document.getElementById('sidebar-name').textContent = this.currentUser.name;
        document.getElementById('sidebar-class').textContent = this.currentUser.class + ' сынып';

        this.calculateStats();
        this.renderSubjectsList();
        this.updateSubjectSelect();
        this.checkCriticalAlerts();
        
        if (!this.buttonsBound) {
            this.bindAllButtons();
            this.buttonsBound = true;
        }
    },

    checkCriticalAlerts() {
        const critical = Storage.checkCriticalGrades();
        const aiWidget = document.getElementById('ai-result');

        if (critical.hasCritical) {
            aiWidget.style.borderColor = '#ef4444';
            aiWidget.style.borderWidth = '2px';
            
            const warnings = critical.subjects.map(s => 
                `⚠️ ${s.name}: ${s.average}`
            ).join('\n');
            
            aiWidget.innerHTML = `
                <div class="critical-alert">
                    <div class="critical-header">
                        <span class="critical-icon">🚨</span>
                        <span class="critical-title">Назар аударыңыз!</span>
                    </div>
                    <div class="critical-message">
                        ${critical.subjects.length} пәнде оқу тәуекелі бар:
                    </div>
                    <div class="critical-list">
                        ${critical.subjects.map(s => 
                            `<div class="critical-item">• ${s.name} — ${s.average} балл</div>`
                        ).join('')}
                    </div>
                    <div class="critical-action">
                        AI талдауын сұраңыз
                    </div>
                </div>
            `;
        } else {
            aiWidget.style.borderColor = '';
            aiWidget.style.borderWidth = '';
            aiWidget.innerHTML = '<p>Деректеріңізді талдап, жеке ұсыныстар алыңыз</p>';
        }
    },

    calculateStats() {
        const grades = Object.values(this.currentUser.grades);
        if (grades.length === 0) {
            document.getElementById('average-grade').textContent = '0';
            document.getElementById('total-grades').textContent = '0';
            return;
        }
        const totalGrades = grades.reduce((sum, g) => sum + g.history.length, 0);
        const average = grades.reduce((sum, g) => sum + g.current, 0) / grades.length;

        document.getElementById('average-grade').textContent = Math.round(average * 10) / 10;
        document.getElementById('total-grades').textContent = totalGrades;
        document.getElementById('attendance').textContent = this.currentUser.attendance + '%';
    },

    renderSubjectsList() {
        const container = document.getElementById('sidebar-subjects-list');
        container.innerHTML = '';

        Object.keys(this.currentUser.grades).forEach(subject => {
            const grade = this.currentUser.grades[subject].current;
            const item = document.createElement('div');
            item.className = 'sidebar-subject-item';
            item.innerHTML = `
                <div class="sidebar-subject-name">${subject}</div>
                <div class="sidebar-subject-grade">${grade}</div>
            `;
            container.appendChild(item);
        });
    },

    updateSubjectSelect() {
        const select = document.getElementById('grade-subject');
        if (!select) return;
        select.innerHTML = '';
        Object.keys(this.currentUser.grades).forEach(subject => {
            const option = document.createElement('option');
            option.value = subject;
            option.textContent = subject;
            select.appendChild(option);
        });
        document.getElementById('grade-date').value = new Date().toISOString().split('T')[0];
    },

    bindAllButtons() {
        // Grade form
        document.getElementById('grade-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const subject = document.getElementById('grade-subject').value;
            const grade = document.getElementById('grade-value').value;
            const date = document.getElementById('grade-date').value;

            const result = Storage.addGrade(localStorage.getItem('edsystem_current'), subject, grade, date);

            if (result.success) {
                this.showToast(result.message + '. Жаңа: ' + result.newAverage);
                document.getElementById('grade-value').value = '';
                this.loadUserData();
                if (Charts.refreshAll) Charts.refreshAll();
            } else {
                this.showToast(result.message, 'error');
            }
        });

        // Subject form
        document.getElementById('subject-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const subjectName = document.getElementById('subject-name').value.trim();

            if (this.currentUser.grades[subjectName]) {
                this.showToast('Бұл пән бар', 'error');
                return;
            }

            const users = JSON.parse(localStorage.getItem('edsystem_users'));
            const username = localStorage.getItem('edsystem_current');

            users[username].grades[subjectName] = { current: 0, history: [] };
            localStorage.setItem('edsystem_users', JSON.stringify(users));
            this.currentUser = users[username];

            this.showToast('Пән қосылды');
            document.getElementById('subject-name').value = '';
            this.loadUserData();
        });

        // Forecast
        document.getElementById('calc-forecast').addEventListener('click', () => {
            const target = parseInt(document.getElementById('forecast-target').value);
            if (!target || target < 0 || target > 100) {
                this.showToast('0-100 арасында сан енгізіңіз', 'error');
                return;
            }
            const result = Storage.calculateForecast(target);
            this.showForecastResult(result, target);
        });

        // Export
        document.getElementById('export-btn').addEventListener('click', () => {
            const result = Storage.exportUserData();
            if (result.success) {
                this.showToast(result.message);
            } else {
                this.showToast(result.message, 'error');
            }
        });

        // Import JSON
        document.getElementById('import-file').addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const result = await Storage.importUserData(file);
            if (result.success) {
                this.showToast(result.message);
                this.loadUserData();
                if (Charts.refreshAll) Charts.refreshAll();
            } else {
                this.showToast(result.message, 'error');
            }
            e.target.value = '';
        });

        // Import Excel
        document.getElementById('import-excel').addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                try {
                    const data = new Uint8Array(event.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });
                    const jsonData = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);
                    const result = Storage.importGradesFromExcel(jsonData);

                    if (result.success) {
                        this.showToast(result.message);
                        this.loadUserData();
                        if (Charts.refreshAll) Charts.refreshAll();

                        const aiResult = document.getElementById('ai-result');
                        if (aiResult) {
                            aiResult.innerHTML = '<div class="ai-loading"><div class="spinner"></div><span>ИИ талдап жатыр...</span></div>';
                        }

                        setTimeout(async () => {
                            const studentData = Storage.prepareStudentData();
                            const aiData = await Storage.getAIRecommendations(studentData);
                            if (aiData.success) {
                                this.typeWriter(aiData.recommendation, aiResult, null);
                            } else {
                                aiResult.innerHTML = `<p style="color: #ef4444;">❌ ${aiData.message}</p>`;
                            }
                        }, 500);
                    } else {
                        this.showToast(result.message, 'error');
                    }
                } catch (error) {
                    this.showToast('Excel қатесі: ' + error.message, 'error');
                }
            };
            reader.readAsArrayBuffer(file);
            e.target.value = '';
        });

        // Download Excel Template
        const templateBtn = document.getElementById('download-template-btn');
        if (templateBtn) {
            templateBtn.addEventListener('click', () => {
                Storage.downloadExcelTemplate();
                this.showToast('Үлгі жүктелді');
            });
        }

        // AI Analyze
        const aiBtn = document.getElementById('ai-analyze-btn');
        if (aiBtn) {
            aiBtn.addEventListener('click', async () => {
                const btn = document.getElementById('ai-analyze-btn');
                const btnText = document.getElementById('ai-btn-text');
                const resultContainer = document.getElementById('ai-result');

                btn.disabled = true;
                btnText.textContent = 'Жүктелуде...';
                resultContainer.innerHTML = `
                    <div class="ai-loading">
                        <div class="spinner"></div>
                        <span>ИИ талдап жатыр...</span>
                    </div>
                `;

                const studentData = Storage.prepareStudentData();
                const result = await Storage.getAIRecommendations(studentData);

                if (result.success) {
                    resultContainer.innerHTML = `<div class="ai-result-content">${result.recommendation.replace(/\n/g, '<br>')}</div>`;
                    this.showToast('Талдау аяқталды', 'success');
                } else {
                    resultContainer.innerHTML = `<p style="color: #ef4444;">❌ ${result.message}</p>`;
                    this.showToast(result.message, 'error');
                }

            btn.disabled = false;
            btnText.textContent = 'Қайта талдау';
            });
        }
    },

    showForecastResult(result, target) {
        const container = document.getElementById('forecast-result');

        if (!result.success) {
            container.innerHTML = `<p style="color: #ef4444;">❌ ${result.message}</p>`;
            return;
        }

        if (result.neededGrades === 0) {
            container.innerHTML = `
                <div class="result">✓</div>
                <p style="margin-top: 8px; color: #10b981; font-weight: 600;">${result.message}</p>
            `;
        } else {
            container.innerHTML = `
                <div class="result">${result.neededGrades}</div>
                <p style="margin-top: 8px; color: var(--text-secondary);">${target} балл алу керек</p>
            `;
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    App.init();
});
