var maxTries = 5;
var lockSeconds = 30;

function showLoginMessage(text) {
    document.getElementById("loginMessage").innerHTML = text;
}

function setSubmitting(on) {
    var button = document.getElementById("signInButton");
    button.disabled = on;
    if (on) {
        button.innerHTML = "Signing in...";
    } else {
        button.innerHTML = "Sign in";
    }
}

function loadRememberedUsername() {
    var saved = localStorage.getItem("restovaRememberedUser");
    if (saved != null) {
        document.getElementById("username").value = saved;
        document.getElementById("rememberMe").checked = true;
    }
}

function rememberChoice(username) {
    if (document.getElementById("rememberMe").checked) {
        localStorage.setItem("restovaRememberedUser", username);
    } else {
        localStorage.removeItem("restovaRememberedUser");
    }
}

function checkLogin() {
    var lockUntil = Number(sessionStorage.getItem("loginLockUntil") || 0);
    if (Date.now() < lockUntil) {
        var secondsLeft = Math.ceil((lockUntil - Date.now()) / 1000);
        showLoginMessage("Too many attempts. Try again in " + secondsLeft + " seconds.");
        return false;
    }

    var username = document.getElementById("username").value.trim();
    var password = document.getElementById("password").value;
    if (username == "" || password == "") {
        showLoginMessage("Please enter your username and password.");
        return false;
    }

    setSubmitting(true);
    showLoginMessage("");

    fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username, password: password })
    })
    .then(function (response) {
        return response.json().then(function (data) {
            return { ok: response.ok, data: data };
        });
    })
    .then(function (result) {
        setSubmitting(false);
        if (!result.ok) {
            failedAttempt(result.data.message);
            return;
        }
        sessionStorage.setItem("loginTries", "0");
        rememberChoice(username);
        sessionStorage.setItem("restovaToken", result.data.token);
        sessionStorage.setItem("restovaUser", result.data.user.name);
        sessionStorage.setItem("restovaRole", result.data.user.role);
        window.location.href = "index.html";
    })
    .catch(function () {
        setSubmitting(false);
        showLoginMessage("Cannot reach the server. Make sure the backend is running, then try again.");
    });

    return false;
}

function failedAttempt(message) {
    var tries = Number(sessionStorage.getItem("loginTries") || 0) + 1;
    if (tries >= maxTries) {
        sessionStorage.setItem("loginLockUntil", String(Date.now() + lockSeconds * 1000));
        sessionStorage.setItem("loginTries", "0");
        showLoginMessage("Too many attempts. Try again in " + lockSeconds + " seconds.");
    } else {
        sessionStorage.setItem("loginTries", String(tries));
        showLoginMessage(message + " " + (maxTries - tries) + " attempts left.");
    }
    document.getElementById("password").value = "";
}

function togglePassword() {
    var box = document.getElementById("password");
    if (box.type == "password") {
        box.type = "text";
        document.getElementById("toggleText").innerHTML = "Hide";
    } else {
        box.type = "password";
        document.getElementById("toggleText").innerHTML = "Show";
    }
}

loadRememberedUsername();