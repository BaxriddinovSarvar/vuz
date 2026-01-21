const API_URL = "http://localhost:3000/api";

const db = {
    getData: async () => {
        try {
            const response = await fetch(`${API_URL}/data`);
            if (!response.ok) throw new Error("Serverdan noto'g'ri javob keldi");
            return await response.json();
        } catch (error) {
            console.error("Server xatosi:", error);
            alert("Diqqat! Server bilan aloqa yo'q. 'node server.js' ishlayotganini tekshiring.");
            return null;
        }
    },
    saveData: async (data) => {
        try {
            const response = await fetch(`${API_URL}/save`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data)
            });
            if (!response.ok) throw new Error("Saqlashda xatolik");
        } catch (error) {
            console.error("Saqlash xatosi:", error);
            alert("Ma'lumot saqlanmadi! Serverni tekshiring.");
        }
    },
    uploadFile: async (file) => {
        try {
            const formData = new FormData();
            formData.append('file', file);
            const response = await fetch(`${API_URL}/upload`, {
                method: "POST",
                body: formData
            });
            if (!response.ok) throw new Error("Fayl yuklanmadi");
            const result = await response.json();
            return result.fileUrl;
        } catch (error) {
            console.error("Upload xatosi:", error);
            alert("Fayl yuklashda xatolik!");
            return null;
        }
    }
};

const app = {
    currentUser: null,

    init: async function() {
        // Login formasi mavjudligini tekshirish
        const loginForm = document.getElementById('login-form');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.login();
            });
        }

        // Sessiyani tiklash
        const savedUser = localStorage.getItem('uniSessionUser');
        if (savedUser) {
            try {
                this.currentUser = JSON.parse(savedUser);
                document.getElementById('login-section').classList.remove('active-section');
                this.redirectUser();
            } catch (e) {
                console.error("Sessiya xatosi", e);
                localStorage.removeItem('uniSessionUser');
            }
        }
    },

    login: async function() {
        const uVal = document.getElementById('username').value.trim();
        const pVal = document.getElementById('password').value.trim();
        
        const data = await db.getData();
        if (!data) return;

        const user = data.users.find(u => u.id === uVal && u.pass === pVal);

        if (user) {
            this.currentUser = user;
            localStorage.setItem('uniSessionUser', JSON.stringify(user));
            document.getElementById('login-section').classList.remove('active-section');
            this.redirectUser();
        } else {
            alert("Login yoki parol noto'g'ri!");
        }
    },

    redirectUser: async function() {
        const role = this.currentUser.role;
        const name = this.currentUser.name;
        
        if (role === 'admin') {
            this.showPanel('admin-panel', name); await admin.init();
        } else if (role === 'teacher') {
            this.showPanel('teacher-panel', name); await teacher.init();
        } else {
            this.showPanel('student-panel', name); await student.render();
        }
    },

    showPanel: function(panelId, name) {
        document.querySelectorAll('.panel-section').forEach(el => el.style.display = 'none');
        const panel = document.getElementById(panelId);
        if (panel) {
            panel.style.display = 'flex';
            const headerSpan = panel.querySelector('header span');
            if(headerSpan) headerSpan.innerText = name;
        }
    },

    switchTab: function(role, tab) {
        document.querySelectorAll(`#${role}-panel .tab-content`).forEach(el => el.classList.remove('active'));
        const target = document.getElementById(`${role}-${tab}`);
        if(target) target.classList.add('active');
    },

    changePassword: async function(prefix) {
        const oldPass = document.getElementById(prefix + '-old-pass').value;
        const newPass = document.getElementById(prefix + '-new-pass').value;

        if (oldPass !== this.currentUser.pass) return alert("Eski parol xato!");
        if (newPass.length < 3) return alert("Yangi parol kamida 3 ta belgi bo'lishi kerak!");

        const data = await db.getData();
        const idx = data.users.findIndex(u => u.id === this.currentUser.id);
        if (idx > -1) {
            data.users[idx].pass = newPass;
            await db.saveData(data);
            this.currentUser.pass = newPass;
            localStorage.setItem('uniSessionUser', JSON.stringify(this.currentUser));
            alert("Parol muvaffaqiyatli o'zgartirildi!");
            document.getElementById(prefix + '-old-pass').value = '';
            document.getElementById(prefix + '-new-pass').value = '';
        }
    },

    logout: function() {
        localStorage.removeItem('uniSessionUser');
        location.reload();
    }
};

// --- ADMIN ---
const admin = {
    init: async function() {
        await this.fillSubjectSelect('sch-subj');
        await this.fillSubjectSelect('new-tch-subject');
        await this.renderStudents();
        await this.renderTeachers();
        await this.renderSchedule();
    },
    
    fillSubjectSelect: async function(elemId) {
        const data = await db.getData();
        if (!data) return;
        const sel = document.getElementById(elemId);
        if(sel) {
            sel.innerHTML = "";
            data.subjects.forEach(s => sel.innerHTML += `<option>${s}</option>`);
        }
    },

    // TALABA QO'SHISH (TEKSHIRUV BILAN)
    addStudent: async function() {
        const nameInput = document.getElementById('new-st-name');
        const idInput = document.getElementById('new-st-id');
        
        // Elementlar HTML da bormi?
        if (!nameInput || !idInput) {
            console.error("Xatolik: HTML da 'new-st-name' yoki 'new-st-id' topilmadi.");
            return alert("Dasturda xatolik bor: Inputlar topilmadi. F12 Console ni ko'ring.");
        }

        const name = nameInput.value.trim();
        const id = idInput.value.trim();

        if(!name || !id) return alert("Iltimos, Ism va Loginni to'liq kiriting!");

        const data = await db.getData();
        if (!data) return;

        if(data.users.find(u => u.id === id)) return alert("Bu Login ID allaqachon mavjud!");

        data.users.push({ id, pass: "123", role: "student", name });
        await db.saveData(data);
        
        nameInput.value = '';
        idInput.value = '';
        await this.renderStudents();
        alert("Talaba qo'shildi!");
    },

    renderStudents: async function() {
        const data = await db.getData();
        if (!data) return;
        const list = document.getElementById('admin-st-list');
        if (!list) return;

        let html = '<table class="styled-table"><tr><th>ID</th><th>Ism</th><th>Action</th></tr>';
        data.users.filter(u => u.role === 'student').forEach(st => {
            html += `<tr><td>${st.id}</td><td>${st.name}</td><td><button onclick="admin.delUser('${st.id}')" style="color:red">X</button></td></tr>`;
        });
        list.innerHTML = html + '</table>';
    },

    // O'QITUVCHI QO'SHISH (TEKSHIRUV BILAN)
    addTeacher: async function() {
        const nameInput = document.getElementById('new-tch-name');
        const idInput = document.getElementById('new-tch-id');
        const subjInput = document.getElementById('new-tch-subject');

        if (!nameInput || !idInput || !subjInput) {
            console.error("Xatolik: HTML da o'qituvchi inputlari topilmadi.");
            return alert("Xatolik: HTML faylni yangilamagan ko'rinasiz. Inputlar yo'q.");
        }

        const name = nameInput.value.trim();
        const id = idInput.value.trim();
        const subject = subjInput.value;

        if(!name || !id) return alert("Ma'lumotlarni to'liq kiriting!");

        const data = await db.getData();
        if (!data) return;

        if(data.users.find(u => u.id === id)) return alert("Bu Login ID band!");

        data.users.push({ id, pass: "123", role: "teacher", name, subject });
        await db.saveData(data);

        nameInput.value = '';
        idInput.value = '';
        await this.renderTeachers();
        alert("O'qituvchi qo'shildi!");
    },

    renderTeachers: async function() {
        const data = await db.getData();
        if (!data) return;
        const list = document.getElementById('admin-tch-list');
        if (!list) return;

        let html = '<table class="styled-table"><tr><th>ID</th><th>Ism</th><th>Fan</th><th>Action</th></tr>';
        data.users.filter(u => u.role === 'teacher').forEach(tch => {
            html += `<tr>
                <td>${tch.id}</td>
                <td>${tch.name}</td>
                <td><b>${tch.subject || '-'}</b></td>
                <td><button onclick="admin.delUser('${tch.id}')" style="color:red">X</button></td>
            </tr>`;
        });
        list.innerHTML = html + '</table>';
    },

    delUser: async function(id) {
        if(!confirm("Haqiqatan ham o'chirmoqchimisiz?")) return;
        const data = await db.getData();
        if (!data) return;
        
        data.users = data.users.filter(u => u.id !== id);
        await db.saveData(data);
        
        await this.renderStudents();
        await this.renderTeachers();
    },

    addSchedule: async function() {
        const day = document.getElementById('sch-day').value;
        const time = document.getElementById('sch-time').value;
        const subj = document.getElementById('sch-subj').value;
        
        if(!time) return alert("Vaqtni kiriting!");
        
        const data = await db.getData();
        if (!data) return;

        data.schedule.push({ day, time, subject: subj });
        await db.saveData(data);
        await this.renderSchedule();
        alert("Jadvalga qo'shildi!");
    },

    renderSchedule: async function() {
        const data = await db.getData();
        if (!data) return;
        const list = document.getElementById('admin-sch-list');
        
        let html = '<table class="styled-table"><tr><th>Kun</th><th>Vaqt</th><th>Fan</th><th>Action</th></tr>';
        data.schedule.forEach((s, idx) => {
            html += `<tr><td>${s.day}</td><td>${s.time}</td><td>${s.subject}</td><td><button onclick="admin.delSch(${idx})" style="color:red">X</button></td></tr>`;
        });
        list.innerHTML = html + '</table>';
    },

    delSch: async function(idx) {
        const data = await db.getData();
        if (!data) return;
        data.schedule.splice(idx, 1);
        await db.saveData(data);
        await this.renderSchedule();
    }
};

// --- TEACHER ---
const teacher = {
    init: async function() {
        const mySubject = app.currentUser.subject || "Fan biriktirilmagan";
        const display = document.getElementById('teacher-subject-display');
        if(display) display.innerText = mySubject;
        
        const subInp = document.getElementById('grade-subject');
        if(subInp) subInp.value = mySubject;
        const dlInp = document.getElementById('dl-subject');
        if(dlInp) dlInp.value = mySubject;

        await this.fillStudentSelects();
        await this.renderGrades();
        await this.renderDeadlines();
    },
    fillStudentSelects: async function() {
        const data = await db.getData();
        if(!data) return;
        const sel = document.getElementById('grade-student');
        if(sel) {
            sel.innerHTML = "";
            data.users.filter(u => u.role === 'student').forEach(st => sel.innerHTML += `<option value="${st.id}">${st.name}</option>`);
        }
    },
    // ... teacher obyekti ichida ...

    addGrade: async function() {
        const stId = document.getElementById('grade-student').value;
        const val = document.getElementById('grade-value').value;
        const mySubject = app.currentUser.subject;

        if(!mySubject) return alert("Sizga fan biriktirilmagan!");
        if(!val) return alert("Bahoni kiriting!");

        // --- YANGI TEKSHIRUV ---
        // Agar baho 1 dan kichik yoki 5 dan katta bo'lsa, xatolik beramiz
        if (val < 0 || val > 5) {
            return alert("Baho faqat 2, 3, 4 yoki 5 bo'lishi mumkin!");
        }
        // -----------------------

        const data = await db.getData();
        
        // Qo'shimcha tekshiruv: Talabaga bu fandan baho qo'yilganmi?
        // (Agar bir kunda 2 marta baholash mumkin bo'lsa, bu qismni o'chirib tashlang)
        // const exists = data.grades.find(g => g.studentId === stId && g.subject === mySubject);
        // if(exists) return alert("Bu talabaga allaqachon baho qo'yilgan!");

        data.grades.push({ studentId: stId, subject: mySubject, grade: val });
        await db.saveData(data);
        
        document.getElementById('grade-value').value = '';
        await this.renderGrades();
        alert("Baho qo'yildi!");
    },

    // ... qolgan kodlar ...
    renderGrades: async function() {
        const data = await db.getData();
        if(!data) return;
        const tbody = document.getElementById('teacher-grade-body');
        const mySubject = app.currentUser.subject;
        tbody.innerHTML = "";
        data.grades.filter(g => g.subject === mySubject).forEach((g, idx) => {
            tbody.innerHTML += `<tr><td>${g.studentId}</td><td>${g.subject}</td><td><b>${g.grade}</b></td><td>-</td></tr>`;
        });
    },
    addDeadline: async function() {
        const task = document.getElementById('dl-task').value;
        const date = document.getElementById('dl-date').value;
        const fileInput = document.getElementById('dl-file');
        const mySubject = app.currentUser.subject;

        if(!task || !date) return alert("Ma'lumotlarni to'liq kiriting!");

        let fileUrl = null;
        if(fileInput && fileInput.files.length > 0) {
            fileUrl = await db.uploadFile(fileInput.files[0]);
            if(!fileUrl) return; // Upload xato bo'lsa to'xtaymiz
        }

        const data = await db.getData();
        data.assignments.push({ 
            id: Date.now(),
            subject: mySubject, 
            task, 
            date, 
            fileUrl 
        });
        await db.saveData(data);
        
        document.getElementById('dl-task').value = '';
        if(fileInput) fileInput.value = '';
        await this.renderDeadlines();
        alert("Vazifa e'lon qilindi!");
    },
    renderDeadlines: async function() {
        const data = await db.getData();
        if(!data) return;
        const mySubject = app.currentUser.subject;
        const list = document.getElementById('teacher-dl-list');
        list.innerHTML = "";
        data.assignments.filter(a => a.subject === mySubject).forEach(a => {
            const fileLink = a.fileUrl ? `<a href="${a.fileUrl}" target="_blank">💾 Fayl</a>` : "";
            list.innerHTML += `<li><b>${a.task}</b> (${a.date}) ${fileLink}</li>`;
        });
    }
};

// --- STUDENT ---
const student = {
    render: async function() {
        const data = await db.getData();
        if(!data) return;
        const myId = app.currentUser.id;

        const sBody = document.getElementById('st-subjects-body');
        const schBody = document.getElementById('st-schedule-body');
        const gBody = document.getElementById('st-grade-body');

        if(sBody) {
            sBody.innerHTML = "";
            data.assignments.forEach(a => {
                const sub = data.submissions.find(s => s.assignmentId === a.id && s.studentId === myId);
                let actionHtml = sub ? `<span style="color:green">✅ Topshirildi</span>` : 
                    `<input type="file" id="sub-file-${a.id}" style="width:180px"> <button onclick="student.submitWork(${a.id})" style="background:#27ae60; color:white; border:none; padding:5px; cursor:pointer;">Yuborish</button>`;
                
                const teacherFile = a.fileUrl ? `<a href="${a.fileUrl}" target="_blank">📥 Yuklash</a>` : "-";
                
                sBody.innerHTML += `<tr><td><b>${a.subject}</b></td><td>${a.task}</td><td>${teacherFile}</td><td style="color:red">${a.date}</td><td>${actionHtml}</td></tr>`;
            });
        }

        if(schBody) {
            schBody.innerHTML = "";
            data.schedule.forEach(s => schBody.innerHTML += `<tr><td>${s.day}</td><td>${s.time}</td><td>${s.subject}</td></tr>`);
        }

        if(gBody) {
            gBody.innerHTML = "";
            data.grades.filter(g => g.studentId === myId).forEach(g => {
                gBody.innerHTML += `<tr><td>${g.subject}</td><td>${g.grade}</td></tr>`;
            });
        }
    },
    submitWork: async function(assignmentId) {
        const fileInput = document.getElementById(`sub-file-${assignmentId}`);
        if (!fileInput || fileInput.files.length === 0) return alert("Fayl tanlang!");

        const fileUrl = await db.uploadFile(fileInput.files[0]);
        if(!fileUrl) return;

        const data = await db.getData();
        data.submissions.push({
            assignmentId: assignmentId,
            studentId: app.currentUser.id,
            fileUrl: fileUrl,
            date: new Date().toISOString().split('T')[0]
        });

        await db.saveData(data);
        alert("Vazifa yuborildi!");
        await this.render();
    },
    downloadDeadlines: async function() {
        const data = await db.getData();
        if(!data) return;
        let txt = "=== VAZIFALAR ===\n\n";
        data.assignments.forEach((a, i) => txt += `${i+1}. ${a.subject}: ${a.task} (${a.date})\n`);
        const blob = new Blob([txt], {type: "text/plain"});
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "Vazifalar.txt";
        a.click();
    }
};

app.init();