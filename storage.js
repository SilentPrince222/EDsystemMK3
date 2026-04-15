// Local Storage Manager
const Storage = {
    SUBJECTS: ['Тарих', 'Түрік тілі', 'Ағылшын тілі', 'Қазақ тілі', 'Химия'],

    /**
     * Создает SHA-256 хеш пароля используя Web Crypto API (SubtleCrypto)
     * С резервным вариантом для file:// протокола
     * @param {string} password - Оригинальный пароль
     * @returns {Promise<string>} Hex-строка хеша
     */
    async hashPassword(password) {
        try {
            if (window.crypto && crypto.subtle) {
                const encoder = new TextEncoder();
                const data = encoder.encode(password);
                const hashBuffer = await crypto.subtle.digest('SHA-256', data);
                const hashArray = Array.from(new Uint8Array(hashBuffer));
                return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
            }
        } catch (e) {
            console.warn('Ошибка Web Crypto API, используется fallback:', e);
        }
        
        let hash = 0;
        for (let i = 0; i < password.length; i++) {
            const char = password.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return 'sha_fallback_' + Math.abs(hash).toString(16) + password.length.toString(16);
    },

    init() {
        if (!localStorage.getItem('edsystem_users')) {
            localStorage.setItem('edsystem_users', JSON.stringify({}));
        }
    },

    async registerUser(username, password, name, classNum) {
        const users = JSON.parse(localStorage.getItem('edsystem_users')) || {};

        if (users[username]) {
            return { success: false, message: 'Бұл пайдаланушы аты бұрыннан бар' };
        }

        // Создаем хеш пароля вместо сохранения в открытом виде
        const passwordHash = await this.hashPassword(password);

        const defaultGrades = {};
        this.SUBJECTS.forEach(subject => {
            defaultGrades[subject] = {
                current: Math.floor(Math.random() * 35) + 60,
                history: this.generateRandomGrades()
            };
        });

        users[username] = {
            passwordHash,
            name,
            class: classNum,
            grades: defaultGrades,
            attendance: 96
        };

        localStorage.setItem('edsystem_users', JSON.stringify(users));
        return { success: true };
    },

    async loginUser(username, password) {
        try {
            const users = JSON.parse(localStorage.getItem('edsystem_users')) || {};

            if (!users[username]) {
                return { success: false, message: 'Пайдаланушы табылмады' };
            }

            const user = users[username];

            // Если у пользователя старый пароль в открытом виде
            if (user.password && !user.passwordHash) {
                // Проверяем пароль напрямую
                if (user.password === password) {
                    // Автоматически мигрируем старого пользователя на хеширование
                    user.passwordHash = await this.hashPassword(password);
                    delete user.password;
                    localStorage.setItem('edsystem_users', JSON.stringify(users));
                    console.log('Пользователь автоматически мигрирован на безопасное хеширование');
                } else {
                    return { success: false, message: 'Пароль қате' };
                }
            } else {
                // Новый формат - сравниваем хеши
                const inputHash = await this.hashPassword(password);
                if (inputHash !== user.passwordHash) {
                    return { success: false, message: 'Пароль қате' };
                }
            }

            localStorage.setItem('edsystem_current', username);
            return { success: true, user: user };
        } catch (e) {
            console.error('Ошибка при входе:', e);
            return { success: false, message: 'Система қатесі: ' + e.message };
        }
    },

    getCurrentUser() {
        const username = localStorage.getItem('edsystem_current');
        if (!username) return null;

        const users = JSON.parse(localStorage.getItem('edsystem_users')) || {};
        if (!users[username]) return null;
        
        return users[username];
    },

    logout() {
        localStorage.removeItem('edsystem_current');
    },

    generateRandomGrades() {
        const grades = [];
        const now = new Date();
        for (let i = 0; i < 8; i++) {
            const date = new Date(now);
            date.setDate(date.getDate() - (8 - i) * 7);
            grades.push({
                value: Math.floor(Math.random() * 35) + 60,
                date: date.toISOString().split('T')[0]
            });
        }
        return grades;
    },

    getSubjectAverages() {
        return {
            'Тарих': 82,
            'Түрік тілі': 78,
            'Ағылшын тілі': 75,
            'Қазақ тілі': 85,
            'Химия': 72
        };
    },

    /**
     * Добавляет новую оценку пользователю и автоматически пересчитывает средний балл
     * @param {string} username - Логин пользователя
     * @param {string} subject - Название предмета
     * @param {number} grade - Оценка
     * @param {string} date - Дата оценки (опционально, по умолчанию сегодня)
     * @returns {Object} Результат операции
     */
    addGrade(username, subject, grade, date = null) {
        try {
            if (!username) {
                return { success: false, message: 'Сіз жүйеге кірмедіңіз' };
            }
            
            const users = JSON.parse(localStorage.getItem('edsystem_users')) || {};

            if (!users[username]) {
                return { success: false, message: 'Пайдаланушы табылмады' };
            }

            if (!users[username].grades[subject]) {
                return { success: false, message: 'Бұл пән жоқ' };
            }

            grade = parseInt(grade);
            if (isNaN(grade) || grade < 0 || grade > 100) {
                return { success: false, message: 'Баға дұрыс емес (0-100)' };
            }

            const user = users[username];

            // Инициализируем предмет если еще нет
            if (!user.grades[subject]) {
                user.grades[subject] = {
                    current: 0,
                    history: []
                };
            }

            // Добавляем оценку с датой
            const gradeEntry = {
                value: grade,
                date: date || new Date().toISOString().split('T')[0]
            };

            user.grades[subject].history.push(gradeEntry);

            // Автоматически пересчитываем средний балл по предмету
            const history = user.grades[subject].history;
            const sum = history.reduce((total, item) => total + item.value, 0);
            user.grades[subject].current = Math.round((sum / history.length) * 10) / 10;

            // Обновляем данные в хранилище
            localStorage.setItem('edsystem_users', JSON.stringify(users));

            return {
                success: true,
                message: 'Баға қосылды',
                newAverage: user.grades[subject].current
            };

        } catch (e) {
            console.error('Ошибка при добавлении оценки:', e);
            return { success: false, message: 'Система қатесі' };
        }
    },

    /**
     * Возвращает общий средний балл пользователя по всем предметам
     * @param {string} username - Логин пользователя
     * @returns {number|null} Общий средний балл
     */
    getOverallAverage(username) {
        const users = JSON.parse(localStorage.getItem('edsystem_users')) || {};

        if (!users[username]) return null;

        const user = users[username];
        const subjectAverages = Object.values(user.grades).map(s => s.current);

        if (subjectAverages.length === 0) return 0;

        const totalSum = subjectAverages.reduce((sum, avg) => sum + avg, 0);
        return Math.round((totalSum / subjectAverages.length) * 10) / 10;
    },

    /**
     * Возвращает все оценки пользователя по указанному предмету
     * @param {string} username - Логин пользователя
     * @param {string} subject - Название предмета
     * @returns {Array|null} Список оценок
     */
    getUserGrades(username, subject) {
        const users = JSON.parse(localStorage.getItem('edsystem_users')) || {};

        if (!users[username] || !users[username].grades[subject]) {
            return null;
        }

        return users[username].grades[subject].history;
    },

    calculateForecast(targetAverage) {
        const username = localStorage.getItem('edsystem_current');
        if (!username) {
            return { success: false, message: 'Сіз жүйеге кірмедіңіз' };
        }

        const users = JSON.parse(localStorage.getItem('edsystem_users')) || {};
        if (!users[username]) {
            return { success: false, message: 'Пайдаланушы табылмады' };
        }

        const user = users[username];
        const allGrades = [];

        Object.values(user.grades).forEach(subject => {
            subject.history.forEach(entry => {
                allGrades.push(entry.value);
            });
        });

        if (allGrades.length === 0) {
            return { success: false, message: 'Бағалар жоқ' };
        }

        const currentSum = allGrades.reduce((sum, g) => sum + g, 0);
        const currentCount = allGrades.length;
        const currentAverage = currentSum / currentCount;

        if (targetAverage > 100 || targetAverage < 0) {
            return { success: false, message: 'Дұрыс емес баға' };
        }

        if (targetAverage > 100) {
            return { 
                success: false, 
                message: 'Максимум 100 балл ғана алуға болады' 
            };
        }

        if (targetAverage > currentAverage) {
            const numerator = targetAverage * currentCount - currentSum;
            const denominator = 100 - targetAverage;
            
            if (denominator <= 0) {
                return { success: false, message: 'Мақсатқа жету мүмкін емес' };
            }

            const neededGrades = Math.ceil(numerator / denominator);
            
            return {
                success: true,
                currentAverage: Math.round(currentAverage * 10) / 10,
                targetAverage: targetAverage,
                neededGrades: neededGrades,
                message: `${neededGrades} дана ${targetAverage} балл алу керек`
            };
        } else {
            return {
                success: true,
                currentAverage: Math.round(currentAverage * 10) / 10,
                targetAverage: targetAverage,
                neededGrades: 0,
                message: 'Сіз бұл мақсатқа қол жеткіздіңіз!'
            };
        }
    },

    prepareStudentData() {
        const username = localStorage.getItem('edsystem_current');
        if (!username) {
            return 'Студент аутентификацияланбаған.';
        }

        const users = JSON.parse(localStorage.getItem('edsystem_users')) || {};
        const user = users[username];

        if (!user) {
            return 'Студент табылмады.';
        }

        if (!user.grades || Object.keys(user.grades).length === 0) {
            return 'Студенттің бағалары жоқ.';
        }

        const reportParts = [];
        const overallGrades = [];

        reportParts.push(`Оқушы: ${user.name}`);
        reportParts.push(`Сынып: ${user.class}`);
        reportParts.push(`Келу пайызы: ${user.attendance}%`);
        reportParts.push('---');
        reportParts.push('Пәндер бойынша талдау:');

        Object.keys(user.grades).forEach(subject => {
            const subjectData = user.grades[subject];
            const history = subjectData.history || [];

            if (history.length === 0) {
                reportParts.push(`Предмет: ${subject}, Средний балл: 0, Динамика: Деректер жоқ`);
                return;
            }

            const grades = history.map(h => typeof h === 'object' ? h.value : h);
            const average = grades.reduce((sum, g) => sum + g, 0) / grades.length;
            overallGrades.push(average);

            let trend = 'Тұрақты';
            if (history.length >= 3) {
                const recentCount = Math.min(3, Math.floor(history.length / 2));
                const recentGrades = grades.slice(-recentCount);
                const olderGrades = grades.slice(0, recentCount);
                
                const recentAvg = recentGrades.reduce((s, g) => s + g, 0) / recentGrades.length;
                const olderAvg = olderGrades.reduce((s, g) => s + g, 0) / olderGrades.length;
                
                const diff = recentAvg - olderAvg;
                if (diff > 2) {
                    trend = 'Растет';
                } else if (diff < -2) {
                    trend = 'Падает';
                }
            }

            reportParts.push(`Предмет: ${subject}, Средний балл: ${Math.round(average * 10) / 10}, Динамика: ${trend}`);
        });

        if (overallGrades.length > 0) {
            const overallAvg = overallGrades.reduce((s, g) => s + g, 0) / overallGrades.length;
            reportParts.push('---');
            reportParts.push(`Жалпы орташа балл: ${Math.round(overallAvg * 10) / 10}`);
        }

        return reportParts.join('\n');
    },

    checkCriticalGrades() {
        const username = localStorage.getItem('edsystem_current');
        if (!username) return { hasCritical: false, subjects: [] };

        const users = JSON.parse(localStorage.getItem('edsystem_users')) || {};
        const user = users[username];
        if (!user || !user.grades) return { hasCritical: false, subjects: [] };

        const CRITICAL_THRESHOLD = 30;
        const criticalSubjects = [];

        Object.keys(user.grades).forEach(subject => {
            const history = user.grades[subject].history || [];
            if (history.length === 0) return;

            const grades = history.map(h => typeof h === 'object' ? h.value : h);
            const average = grades.reduce((sum, g) => sum + g, 0) / grades.length;

            if (average < CRITICAL_THRESHOLD) {
                criticalSubjects.push({
                    name: subject,
                    average: Math.round(average * 10) / 10,
                    historyCount: history.length
                });
            }
        });

        return {
            hasCritical: criticalSubjects.length > 0,
            subjects: criticalSubjects
        };
    },

    exportUserData() {
        try {
            const username = localStorage.getItem('edsystem_current');
            if (!username) {
                return { success: false, message: 'Сіз жүйеге кірмедіңіз' };
            }

            const users = JSON.parse(localStorage.getItem('edsystem_users')) || {};
            const userData = users[username];

            if (!userData) {
                return { success: false, message: 'Пайдаланушы табылмады' };
            }

            const backupData = {
                version: '1.0',
                exportDate: new Date().toISOString(),
                username: username,
                data: userData
            };

            const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            
            const a = document.createElement('a');
            a.href = url;
            a.download = `edsytem_backup_${username}_${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            return { success: true, message: 'Деректер жүктеліп алынды' };
        } catch (e) {
            console.error('Ошибка экспорта:', e);
            return { success: false, message: 'Экспорт қатесі: ' + e.message };
        }
    },

    importUserData(file) {
        return new Promise((resolve) => {
            try {
                const username = localStorage.getItem('edsystem_current');
                if (!username) {
                    resolve({ success: false, message: 'Сіз жүйеге кірмедіңіз' });
                    return;
                }

                if (!file) {
                    resolve({ success: false, message: 'Файл таңдалмады' });
                    return;
                }

                if (!file.name.endsWith('.json')) {
                    resolve({ success: false, message: 'Файл форматы дұрыс емес (.json қажет)' });
                    return;
                }

                const reader = new FileReader();
                reader.onload = (e) => {
                    try {
                        const backupData = JSON.parse(e.target.result);

                        if (!backupData.version || !backupData.data || !backupData.username) {
                            resolve({ success: false, message: 'Файл форматы дұрыс емес' });
                            return;
                        }

                        const users = JSON.parse(localStorage.getItem('edsystem_users')) || {};
                        users[username] = backupData.data;
                        localStorage.setItem('edsystem_users', JSON.stringify(users));

                        resolve({ success: true, message: 'Деректер қалпына келтірілді' });
                    } catch (parseError) {
                        console.error('Ошибка парсинга:', parseError);
                        resolve({ success: false, message: 'Файлды оқу қатесі' });
                    }
                };

                reader.onerror = () => {
                    resolve({ success: false, message: 'Файлды оқу қатесі' });
                };

                reader.readAsText(file);
            } catch (e) {
                console.error('Ошибка импорта:', e);
                resolve({ success: false, message: 'Импорт қатесі: ' + e.message });
            }
        });
    },

    importGradesFromExcel(gradesArray) {
        try {
            const username = localStorage.getItem('edsystem_current');
            if (!username) {
                return { success: false, message: 'Сіз жүйеге кірмедіңіз', imported: 0 };
            }

            if (!Array.isArray(gradesArray) || gradesArray.length === 0) {
                return { success: false, message: 'Excel файлда деректер жоқ', imported: 0 };
            }

            const users = JSON.parse(localStorage.getItem('edsystem_users')) || {};
            if (!users[username]) {
                return { success: false, message: 'Пайдаланушы табылмады', imported: 0 };
            }

            let importedCount = 0;
            let errorCount = 0;
            const errors = [];

            gradesArray.forEach((row, index) => {
                try {
                    const subject = String(row['Предмет'] || row['Пән'] || row['Subject'] || '').trim();
                    let grade = row['Оценка'] || row['Баға'] || row['Grade'];
                    let date = row['Дата'] || row['Күні'] || row['Date'];

                    if (!subject) {
                        errorCount++;
                        errors.push(`Жол ${index + 2}: Пән көрсетілмеген`);
                        return;
                    }

                    grade = parseInt(grade);
                    if (isNaN(grade) || grade < 0 || grade > 100) {
                        errorCount++;
                        errors.push(`Жол ${index + 2}: '${subject}' - баға дұрыс емес (${row['Оценка'] || row['Баға']})`);
                        return;
                    }

                    if (!date) {
                        date = new Date().toISOString().split('T')[0];
                    } else {
                        const parsedDate = new Date(date);
                        if (isNaN(parsedDate.getTime())) {
                            date = new Date().toISOString().split('T')[0];
                        } else {
                            date = parsedDate.toISOString().split('T')[0];
                        }
                    }

                    if (!users[username].grades[subject]) {
                        users[username].grades[subject] = {
                            current: 0,
                            history: []
                        };
                    }

                    users[username].grades[subject].history.push({ value: grade, date });
                    importedCount++;
                } catch (rowError) {
                    errorCount++;
                    errors.push(`Жол ${index + 2}: ${rowError.message}`);
                }
            });

            Object.keys(users[username].grades).forEach(subject => {
                const history = users[username].grades[subject].history;
                if (history.length > 0) {
                    const sum = history.reduce((total, item) => total + item.value, 0);
                    users[username].grades[subject].current = Math.round((sum / history.length) * 10) / 10;
                }
            });

            localStorage.setItem('edsystem_users', JSON.stringify(users));

            let message = `Импорттау сәтті: ${importedCount} баға қосылды`;
            if (errorCount > 0) {
                message += `, ${errorCount} қате`;
            }

            return { 
                success: true, 
                message: message, 
                imported: importedCount, 
                errors: errors.length > 0 ? errors : null 
            };
        } catch (e) {
            console.error('Ошибка импорта Excel:', e);
            return { success: false, message: 'Excel импорт қатесі: ' + e.message, imported: 0 };
        }
    },

    downloadExcelTemplate() {
        const templateData = [
            ['Предмет', 'Оценка', 'Дата'],
            ['Тарих', '85', '2024-03-15'],
            ['Қазақ тілі', '78', '2024-03-14'],
            ['Ағылшын тілі', '92', '2024-03-13'],
            ['Химия', '88', '2024-03-12'],
            ['Түрік тілі', '81', '2024-03-11']
        ];

        const ws = XLSX.utils.aoa_to_sheet(templateData);
        ws['!cols'] = [
            { wch: 20 },
            { wch: 10 },
            { wch: 12 }
        ];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Бағалар');

        XLSX.writeFile(wb, 'edsystem_template.xlsx');
        return { success: true, message: 'Үлгі жүктелді' };
    },

    async getAIRecommendations(studentData) {
        const API_KEY = 'AIzaSyALJVKC8hfYyV0xxc7stGhd6i0X-tcbgAI';
        const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${API_KEY}`;

        const systemInstruction = `Ты — академический наставник. Твоя цель — проанализировать успеваемость ученика и дать персональные рекомендации.

Структура ответа ОБЯЗАТЕЛЬНА:
1. **Анализ текущей ситуации** — краткий анализ успеваемости по предметам
2. **Прогноз на четверть** — предполагаемый результат в конце четверти  
3. **3 конкретных шага для улучшения** — практические рекомендации

Отвечай на русском или казахском языке. Будь конкретным и конструктивным.`;

        const userPrompt = `Проанализируй успеваемость ученика:\n\n${studentData}`;

        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    contents: [{
                        parts: [{
                            text: userPrompt
                        }]
                    }],
                    systemInstruction: {
                        parts: [{
                            text: systemInstruction
                        }]
                    },
                    generationConfig: {
                        temperature: 0.7,
                        maxOutputTokens: 1000
                    }
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`API error: ${response.status} - ${errorText}`);
            }

            const data = await response.json();
            const recommendation = data.candidates?.[0]?.content?.parts?.[0]?.text;

            if (!recommendation) {
                throw new Error('Бос жауап ИИ-ден');
            }

            return {
                success: true,
                recommendation: recommendation
            };

        } catch (error) {
            console.error('AI API Error:', error);
            return {
                success: false,
                message: 'ИИ сұранысын өңдеу қатесі: ' + error.message
            };
        }
    }
};

Storage.init();