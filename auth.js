// Authentication System
const Auth = {
    init() {
        this.bindEvents();
        this.checkAuth();
    },

    bindEvents() {
        document.getElementById('login-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleLogin();
        });

        document.getElementById('show-register').addEventListener('click', () => {
            this.toggleRegisterForm();
        });

        document.querySelector('.logout-btn').addEventListener('click', () => {
            this.logout();
        });
    },

    async handleLogin() {
        const username = document.getElementById('login-username').value;
        const password = document.getElementById('login-password').value;

        const result = await Storage.loginUser(username, password);

        if (result.success) {
            this.showMainApp();
            App.loadUserData();
        } else {
            App.showToast(result.message, 'error');
        }
    },

    toggleRegisterForm() {
        const authCard = document.querySelector('.auth-card');
        authCard.innerHTML = `
            <h2>Тіркелу</h2>
            <form id="register-form">
                <div class="form-group">
                    <label>Аты-жөні</label>
                    <input type="text" id="reg-name" required>
                </div>
                <div class="form-group">
                    <label>Сынып</label>
                    <input type="text" id="reg-class" required placeholder="9 А">
                </div>
                <div class="form-group">
                    <label>Логин</label>
                    <input type="text" id="reg-username" required>
                </div>
                <div class="form-group">
                    <label>Пароль</label>
                    <input type="password" id="reg-password" required>
                </div>
                <button type="submit" class="btn btn-primary">Тіркелу</button>
            </form>
            <p class="auth-switch">Аккаунтыңыз бар ма? <button id="show-login">Кіру</button></p>
        `;

        document.getElementById('register-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleRegister();
        });

        document.getElementById('show-login').addEventListener('click', () => {
            location.reload();
        });
    },

    async handleRegister() {
        const name = document.getElementById('reg-name').value;
        const classNum = document.getElementById('reg-class').value;
        const username = document.getElementById('reg-username').value;
        const password = document.getElementById('reg-password').value;

        const result = await Storage.registerUser(username, password, name, classNum);

        if (result.success) {
            App.showToast('Сәтті тіркелді!');
            setTimeout(() => location.reload(), 1500);
        } else {
            App.showToast(result.message, 'error');
        }
    },

    checkAuth() {
        const user = Storage.getCurrentUser();
        if (user) {
            this.showMainApp();
            App.loadUserData();
        }
    },

    showMainApp() {
        document.getElementById('auth-screen').classList.add('hidden');
        document.getElementById('main-content').classList.remove('hidden');
    },

    logout() {
        Storage.logout();
        App.buttonsBound = false;
        App.currentUser = null;
        location.reload();
    }
};
