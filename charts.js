// Charts Manager
const Charts = {
    radarChart: null,
    progressChart: null,
    analyticsRadarChart: null,

    getDefaultFont() {
        return {
            family: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
            size: 12,
            weight: '500'
        };
    },

    initRadarChart(userData) {
        const skeleton = document.getElementById('radar-skeleton');
        const canvas = document.getElementById('radar-chart');
        if (skeleton) skeleton.style.display = 'none';
        if (canvas) canvas.style.display = 'block';

        const ctx = document.getElementById('radar-chart').getContext('2d');

        const subjects = Object.keys(userData.grades);
        const userGrades = subjects.map(subject => userData.grades[subject].current);
        const averageGrades = subjects.map(subject => Storage.getSubjectAverages()[subject] || 75);

        Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, sans-serif";

        this.radarChart = new Chart(ctx, {
            type: 'radar',
            data: {
                labels: subjects,
                datasets: [
                    {
                        label: 'Сіздің нәтижеңіз',
                        data: userGrades,
                        backgroundColor: 'transparent',
                        borderColor: '#0047FF',
                        borderWidth: 3,
                        pointBackgroundColor: '#0047FF',
                        pointBorderColor: '#ffffff',
                        pointBorderWidth: 2,
                        pointRadius: 6,
                        pointHoverRadius: 8
                    },
                    {
                        label: 'Сынып орташасы',
                        data: averageGrades,
                        backgroundColor: 'transparent',
                        borderColor: '#6b7280',
                        borderWidth: 1.5,
                        borderDash: [5, 5],
                        pointBackgroundColor: '#6b7280',
                        pointBorderColor: '#ffffff',
                        pointBorderWidth: 2,
                        pointRadius: 4,
                        pointHoverRadius: 6
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    r: {
                        beginAtZero: true,
                        min: 0,
                        max: 100,
                        ticks: {
                            stepSize: 20,
                            font: {
                                family: "'Inter', sans-serif",
                                size: 11,
                                weight: '500'
                            },
                            color: '#6b7280',
                            backdropColor: 'transparent'
                        },
                        grid: {
                            color: '#e5e7eb',
                            lineWidth: 1
                        },
                        angleLines: {
                            color: '#e5e7eb',
                            lineWidth: 1
                        },
                        pointLabels: {
                            font: {
                                family: "'Inter', sans-serif",
                                size: 13,
                                weight: '600'
                            },
                            color: '#1a1a1b'
                        }
                    }
                },
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            font: {
                                family: "'Inter', sans-serif",
                                size: 12,
                                weight: '500'
                            },
                            color: '#6b7280',
                            padding: 20,
                            usePointStyle: true,
                            pointStyle: 'circle'
                        }
                    },
                    tooltip: {
                        backgroundColor: '#1a1a1b',
                        titleFont: {
                            family: "'Inter', sans-serif",
                            size: 13,
                            weight: '600'
                        },
                        bodyFont: {
                            family: "'Inter', sans-serif",
                            size: 12
                        },
                        padding: 12,
                        cornerRadius: 6
                    }
                }
            }
        });
    },

    initProgressChart(userData) {
        const skeleton = document.getElementById('progress-skeleton');
        const canvas = document.getElementById('progress-chart');
        if (skeleton) skeleton.style.display = 'none';
        if (canvas) canvas.style.display = 'block';

        const ctx = document.getElementById('progress-chart').getContext('2d');

        const allDates = new Set();
        Object.values(userData.grades).forEach(subject => {
            subject.history.forEach(entry => {
                if (entry.date) allDates.add(entry.date);
            });
        });
        
        const sortedDates = Array.from(allDates).sort();
        const months = sortedDates.length > 0 
            ? sortedDates.map(d => {
                const date = new Date(d);
                return date.toLocaleDateString('kk-KZ', { month: 'short', day: 'numeric' });
            })
            : ['Деректер жоқ'];

        const subjects = Object.keys(userData.grades);
        const colors = ['#0047FF', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

        const datasets = subjects.map((subject, index) => {
            const color = colors[index % colors.length];
            return {
                label: subject,
                data: userData.grades[subject].history.map(g => typeof g === 'object' ? g.value : g),
                borderColor: color,
                borderWidth: 2.5,
                stepped: 'middle',
                fill: false,
                pointRadius: 6,
                pointHoverRadius: 8,
                pointBackgroundColor: '#ffffff',
                pointBorderColor: color,
                pointBorderWidth: 3,
                pointHoverBackgroundColor: color,
                pointHoverBorderColor: '#ffffff',
                pointHoverBorderWidth: 3
            };
        });

        this.progressChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: months,
                datasets: datasets
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                interaction: {
                    intersect: false,
                    mode: 'index'
                },
                scales: {
                    x: {
                        grid: {
                            color: '#f3f4f6',
                            lineWidth: 1
                        },
                        ticks: {
                            font: {
                                family: "'Inter', sans-serif",
                                size: 11,
                                weight: '500'
                            },
                            color: '#6b7280'
                        }
                    },
                    y: {
                        min: 0,
                        max: 100,
                        ticks: {
                            stepSize: 10,
                            font: {
                                family: "'Inter', sans-serif",
                                size: 11,
                                weight: '500'
                            },
                            color: '#6b7280'
                        },
                        grid: {
                            color: '#e5e7eb',
                            lineWidth: 1
                        }
                    }
                },
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            font: {
                                family: "'Inter', sans-serif",
                                size: 12,
                                weight: '500'
                            },
                            color: '#6b7280',
                            padding: 20,
                            usePointStyle: true,
                            pointStyle: 'circle'
                        }
                    },
                    tooltip: {
                        backgroundColor: '#1a1a1b',
                        titleFont: {
                            family: "'Inter', sans-serif",
                            size: 13,
                            weight: '600'
                        },
                        bodyFont: {
                            family: "'Inter', sans-serif",
                            size: 12
                        },
                        padding: 12,
                        cornerRadius: 6
                    }
                }
            }
        });
    },

    refreshAll() {
        const user = Storage.getCurrentUser();
        if (!user) return;

        if (this.radarChart) {
            this.radarChart.destroy();
            this.radarChart = null;
            this.initRadarChart(user);
        }

        if (this.progressChart) {
            this.progressChart.destroy();
            this.progressChart = null;
            this.initProgressChart(user);
        }

        if (this.analyticsRadarChart) {
            this.analyticsRadarChart.destroy();
            this.analyticsRadarChart = null;
            this.initAnalyticsRadar(user);
        }
    },

    initAnalyticsRadar(userData) {
        const skeleton = document.getElementById('analytics-radar-skeleton');
        const canvas = document.getElementById('analytics-radar-chart');
        if (skeleton) skeleton.style.display = 'none';
        if (canvas) canvas.style.display = 'block';

        const ctx = document.getElementById('analytics-radar-chart').getContext('2d');

        const subjects = Object.keys(userData.grades);
        const userGrades = subjects.map(subject => userData.grades[subject].current);
        const averageGrades = subjects.map(subject => Storage.getSubjectAverages()[subject] || 75);

        Chart.defaults.font.family = "'Inter', -apple-system, sans-serif";

        this.analyticsRadarChart = new Chart(ctx, {
            type: 'radar',
            data: {
                labels: subjects,
                datasets: [
                    {
                        label: 'Сіздің нәтижеңіз',
                        data: userGrades,
                        backgroundColor: 'rgba(0, 71, 255, 0.15)',
                        borderColor: '#0047FF',
                        borderWidth: 2,
                        pointBackgroundColor: '#0047FF',
                        pointBorderColor: '#ffffff',
                        pointBorderWidth: 2,
                        pointRadius: 5
                    },
                    {
                        label: 'Сынып орташасы',
                        data: averageGrades,
                        backgroundColor: 'transparent',
                        borderColor: '#6b7280',
                        borderWidth: 1.5,
                        borderDash: [5, 5],
                        pointBackgroundColor: '#6b7280',
                        pointBorderColor: '#ffffff',
                        pointBorderWidth: 2,
                        pointRadius: 4
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    r: {
                        beginAtZero: true,
                        min: 0,
                        max: 100,
                        ticks: { stepSize: 20, color: '#6b7280' },
                        grid: { color: '#e5e7eb' },
                        angleLines: { color: '#e5e7eb' },
                        pointLabels: { color: '#1a1a1b', font: { size: 12, weight: '600' } }
                    }
                },
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { color: '#6b7280', padding: 20, usePointStyle: true }
                    }
                }
            }
        });
    }
};
