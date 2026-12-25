const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const levelText = document.getElementById("level");
const timerText = document.getElementById("timer");
const waterText = document.getElementById("water");
const windText = document.getElementById("wind");
const scoreText = document.getElementById("score");

const startScreen = document.getElementById("startScreen");
const messageScreen = document.getElementById("messageScreen");
const gameOverScreen = document.getElementById("gameOverScreen");

const startBtn = document.getElementById("startBtn");
const nextBtn = document.getElementById("nextBtn");
const restartBtn = document.getElementById("restartBtn");

const messageTitle = document.getElementById("messageTitle");
const messageText = document.getElementById("messageText");

const W = canvas.width;
const H = canvas.height;

let gameRunning = false;
let currentLevel = 1;
let score = 0;
let timeLeft = 60;
let water = 0;
let elapsed = 0;

let angle = 0;
let velocity = 0;
let focus = 50;

let wind = "STEADY";
let windStrength = 0.5;
let windTimer = 0;

let lastTime = 0;
let animationId = null;

let targets = [];
let particles = [];
let captured = 0;
let captureFlash = 0;

const keys = {};

const aperture = {
x: 450,
y: 255,
radius: 105,
blades: 6
};

// --------------------------------
// LEVEL SETUP
// --------------------------------

function setupLevel(level) {

currentLevel = level;

timeLeft = level === 1 ? 60 : 70;
water = 0;
elapsed = 0;

angle = 0;
velocity = 0;
focus = 50;

wind = "STEADY";
windTimer = 0;

captured = 0;
captureFlash = 0;

targets = [];

if (level === 1) {

    targets.push({
        x: 450,
        y: 105,
        lane: 0,
        captured: false,
        requiredAngle: 45,
        requiredFocus: 65
    });

} else {

    targets.push({
        x: 270,
        y: 105,
        lane: 0,
        captured: false,
        requiredAngle: 45,
        requiredFocus: 65
    });

    targets.push({
        x: 630,
        y: 105,
        lane: 1,
        captured: false,
        requiredAngle: -45,
        requiredFocus: 80
    });

}

particles = [];

updateHUD();

}

// --------------------------------
// START AND RESTART
// --------------------------------

function startGame() {

setupLevel(1);

score = 0;

startScreen.classList.add("hidden");
messageScreen.classList.add("hidden");
gameOverScreen.classList.add("hidden");

gameRunning = true;

lastTime = performance.now();

cancelAnimationFrame(animationId);

animationId = requestAnimationFrame(gameLoop);

}

function startNextLevel() {

setupLevel(2);

messageScreen.classList.add("hidden");

gameRunning = true;

lastTime = performance.now();

animationId = requestAnimationFrame(gameLoop);

}

function restartGame() {

cancelAnimationFrame(animationId);

score = 0;

gameOverScreen.classList.add("hidden");
messageScreen.classList.add("hidden");

startGame();

}

startBtn.addEventListener("click", startGame);
nextBtn.addEventListener("click", startNextLevel);
restartBtn.addEventListener("click", restartGame);

// --------------------------------
// KEYBOARD CONTROLS
// --------------------------------

window.addEventListener("keydown", (e) => {

keys[e.code] = true;

if (
    ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"]
    .includes(e.code)
) {
    e.preventDefault();
}

if (e.code === "Space" && gameRunning) {
    captureTarget();
}

});

window.addEventListener("keyup", (e) => {
keys[e.code] = false;
});

// --------------------------------
// MOUSE CONTROLS
// --------------------------------

canvas.addEventListener("mousemove", (e) => {

if (!gameRunning || e.buttons !== 1) return;

const rect = canvas.getBoundingClientRect();

const mouseX = (e.clientX - rect.left) * W / rect.width;
const mouseY = (e.clientY - rect.top) * H / rect.height;

angle = Math.atan2(
    mouseY - aperture.y,
    mouseX - aperture.x
) * 180 / Math.PI;

velocity = 0;

});

canvas.addEventListener("click", (e) => {

if (!gameRunning) return;

const rect = canvas.getBoundingClientRect();

const mouseX = (e.clientX - rect.left) * W / rect.width;
const mouseY = (e.clientY - rect.top) * H / rect.height;

if (
    Math.hypot(
        mouseX - aperture.x,
        mouseY - aperture.y
    ) < 150
) {
    captureTarget();
}

});

// --------------------------------
// MAIN GAME LOOP
// --------------------------------

function gameLoop(timestamp) {

if (!gameRunning) return;

const dt = Math.min((timestamp - lastTime) / 1000, 0.05);

lastTime = timestamp;

update(dt);
draw();

if (gameRunning) {
    animationId = requestAnimationFrame(gameLoop);
}

}

// --------------------------------
// UPDATE GAME
// --------------------------------

function update(dt) {

elapsed += dt;
timeLeft -= dt;

if (timeLeft <= 0) {
    timeLeft = 0;
    endGame(false, "Time ran out! The light has faded.");
    return;
}

// Rising water: every 10 seconds

water = Math.min(100, Math.floor(elapsed / 10) * 15);

if (water >= 90) {
    endGame(false, "The rising water submerged the control mechanism!");
    return;
}

// Wind cycle

windTimer += dt;

if (windTimer > 6) {

    windTimer = 0;

    const random = Math.random();

    if (random < 0.35) {
        wind = "GUST";
        windStrength = 1.8;
    } else if (random < 0.65) {
        wind = "LULL";
        windStrength = 0.1;
    } else {
        wind = "STEADY";
        windStrength = 0.5;
    }

}

// Keyboard movement

if (keys["ArrowLeft"]) {
    velocity -= 100 * dt;
}

if (keys["ArrowRight"]) {
    velocity += 100 * dt;
}

// Momentum and wind influence

if (wind === "GUST") {
    velocity += (Math.random() - 0.5) * 35 * dt;
}

if (wind === "LULL") {
    velocity *= 0.96;
} else {
    velocity *= 0.985;
}

angle += velocity * dt;

angle = Math.max(-180, Math.min(180, angle));

// Focus adjustment

if (keys["ArrowUp"]) {
    focus += 45 * dt;
}

if (keys["ArrowDown"]) {
    focus -= 45 * dt;
}

focus = Math.max(0, Math.min(100, focus));

// Capture effects

captureFlash = Math.max(0, captureFlash - dt);

updateParticles(dt);

updateHUD();

}

// --------------------------------
// CAPTURE SILHOUETTE
// --------------------------------

function captureTarget() {

if (!gameRunning) return;

const target = targets.find(t => !t.captured);

if (!target) return;

const targetAngle = target.requiredAngle;

const angleDifference = Math.abs(angle - targetAngle);

const focusDifference = Math.abs(focus - target.requiredFocus);

// Aperture must be aligned and properly focused.

if (angleDifference <= 12 && focusDifference <= 12) {

    target.captured = true;

    captured++;

    score += 100;

    captureFlash = 1;

    createParticles(target.x, target.y);

    if (captured === targets.length) {

        if (currentLevel === 1) {

            gameRunning = false;

            messageTitle.textContent = "LEVEL 1 COMPLETE!";

            messageText.textContent =
                "Excellent! You captured the sharp silhouette. Prepare for the dual-target challenge.";

            nextBtn.textContent = "START LEVEL 2";

            messageScreen.classList.remove("hidden");

        } else {

            score += 200;

            endGame(true, "Amazing! Both silhouettes captured successfully!");

        }

    }

} else {

    score = Math.max(0, score - 10);

    captureFlash = 0.2;

}

updateHUD();

}

// --------------------------------
// PARTICLES
// --------------------------------

function createParticles(x, y) {

for (let i = 0; i < 25; i++) {

    particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 150,
        vy: (Math.random() - 0.5) * 150,
        life: 1
    });

}

}

function updateParticles(dt) {

particles.forEach(p => {

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    p.life -= dt;

});

particles = particles.filter(p => p.life > 0);

}

// --------------------------------
// HUD
// --------------------------------

function updateHUD() {

levelText.textContent = currentLevel;

timerText.textContent = Math.ceil(timeLeft);

waterText.textContent = water;

windText.textContent = wind;

scoreText.textContent = score;

}

// --------------------------------
// DRAW BACKGROUND
// --------------------------------

function drawBackground() {

const gradient = ctx.createLinearGradient(0, 0, 0, H);

gradient.addColorStop(0, "#102f45");
gradient.addColorStop(1, "#061522");

ctx.fillStyle = gradient;

ctx.fillRect(0, 0, W, H);

// Stars

for (let i = 0; i < 35; i++) {

    const x = (i * 127) % W;
    const y = (i * 67) % 190;

    ctx.fillStyle = "rgba(255,255,255,0.5)";

    ctx.fillRect(x, y, 2, 2);

}

// Background platform

ctx.fillStyle = "#254a59";

ctx.fillRect(0, 390, W, 110);

ctx.fillStyle = "#477c87";

ctx.fillRect(0, 390, W, 8);

}

// --------------------------------
// DRAW WIND
// --------------------------------

function drawWind() {

ctx.strokeStyle = "rgba(120,220,255,0.25)";
ctx.lineWidth = 2;

for (let i = 0; i < 7; i++) {

    const x = ((elapsed * 65 + i * 145) % 1000) - 50;
    const y = 50 + i * 35;

    ctx.beginPath();

    ctx.moveTo(x, y);
    ctx.lineTo(x + 45, y);

    ctx.stroke();

}

}

// --------------------------------
// DRAW TARGETS
// --------------------------------

function drawTargets() {

targets.forEach((t, index) => {

    if (t.captured) {

        ctx.fillStyle = "#55ffbb";

        ctx.font = "bold 18px Arial";

        ctx.textAlign = "center";

        ctx.fillText("CAPTURED ✓", t.x, t.y - 35);

        return;

    }

    // Target frame

    ctx.strokeStyle = "#6deaff";
    ctx.lineWidth = 2;

    ctx.strokeRect(t.x - 65, t.y - 55, 130, 110);

    // Silhouette

    ctx.fillStyle = "#020b13";

    ctx.beginPath();

    ctx.arc(t.x, t.y - 17, 19, 0, Math.PI * 2);

    ctx.fill();

    ctx.fillRect(t.x - 17, t.y + 2, 34, 43);

    ctx.fillRect(t.x - 32, t.y + 9, 15, 35);
    ctx.fillRect(t.x + 17, t.y + 9, 15, 35);

    ctx.fillStyle = "#c1efff";

    ctx.font = "12px Arial";

    ctx.textAlign = "center";

    ctx.fillText(
        currentLevel === 1 ? "TARGET" : "LANE " + (index + 1),
        t.x,
        t.y - 65
    );

});

}

// --------------------------------
// DRAW APERTURE
// --------------------------------

function drawAperture() {

const cx = aperture.x;
const cy = aperture.y;

// Outer mechanism

ctx.beginPath();

ctx.arc(cx, cy, aperture.radius + 25, 0, Math.PI * 2);

ctx.strokeStyle = "#7bc7d6";
ctx.lineWidth = 9;

ctx.stroke();

ctx.beginPath();

ctx.arc(cx, cy, aperture.radius + 13, 0, Math.PI * 2);

ctx.strokeStyle = "#254e63";
ctx.lineWidth = 4;

ctx.stroke();

// Iris blades

const opening = 25 + focus * 0.65;

for (let i = 0; i < aperture.blades; i++) {

    const a = (Math.PI * 2 / aperture.blades) * i + angle * Math.PI / 180;

    const inner = opening;
    const outer = aperture.radius;

    const x1 = cx + Math.cos(a) * inner;
    const y1 = cy + Math.sin(a) * inner;

    const x2 = cx + Math.cos(a + 0.45) * outer;
    const y2 = cy + Math.sin(a + 0.45) * outer;

    const x3 = cx + Math.cos(a + 1.05) * outer;
    const y3 = cy + Math.sin(a + 1.05) * outer;

    const x4 = cx + Math.cos(a + 0.6) * inner;
    const y4 = cy + Math.sin(a + 0.6) * inner;

    ctx.beginPath();

    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);

    ctx.closePath();

    ctx.fillStyle = "#159bb0";

    ctx.fill();

    ctx.strokeStyle = "#78eaff";

    ctx.lineWidth = 2;

    ctx.stroke();

}

// Central hub

ctx.beginPath();

ctx.arc(cx, cy, 23, 0, Math.PI * 2);

ctx.fillStyle = "#e2bd68";

ctx.fill();

ctx.strokeStyle = "#fff0a8";

ctx.lineWidth = 3;

ctx.stroke();

ctx.fillStyle = "#142a37";

ctx.font = "bold 11px Arial";

ctx.textAlign = "center";

ctx.fillText("CRANK", cx, cy + 4);

// Direction indicator

const rad = angle * Math.PI / 180;

ctx.beginPath();

ctx.moveTo(cx, cy);

ctx.lineTo(
    cx + Math.cos(rad) * 140,
    cy + Math.sin(rad) * 140
);

ctx.strokeStyle = "#ffe18b";

ctx.lineWidth = 3;

ctx.stroke();

}

// --------------------------------
// DRAW WATER
// --------------------------------

function drawWater() {

if (water <= 0) return;

const waterHeight = water * 1.7;

const waterY = H - waterHeight;

ctx.fillStyle = "rgba(0,150,220,0.38)";

ctx.fillRect(0, waterY, W, waterHeight);

ctx.strokeStyle = "#52dfff";

ctx.lineWidth = 3;

ctx.beginPath();

ctx.moveTo(0, waterY);

for (let x = 0; x <= W; x += 20) {

    const wave = Math.sin(x * 0.03 + elapsed * 3) * 5;

    ctx.lineTo(x, waterY + wave);

}

ctx.stroke();

if (water >= 60) {

    ctx.fillStyle = "#ffb45e";

    ctx.font = "bold 17px Arial";

    ctx.textAlign = "center";

    ctx.fillText("WARNING: CONTROL LEVERS SUBMERGING!", W / 2, 365);

}

}

// --------------------------------
// DRAW CONTROL LEVERS
// --------------------------------

function drawLevers() {

const submerged = water >= 60;

ctx.fillStyle = submerged ? "#397d99" : "#d7a94f";

ctx.fillRect(80, 335, 18, 65);

ctx.fillRect(75, 330, 28, 12);

ctx.fillStyle = "#d7a94f";

ctx.fillRect(145, 350, 12, 50);

ctx.fillRect(138, 345, 26, 10);

}

// --------------------------------
// DRAW PARTICLES
// --------------------------------

function drawParticles() {

particles.forEach(p => {

    ctx.globalAlpha = p.life;

    ctx.fillStyle = "#6effe1";

    ctx.beginPath();

    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);

    ctx.fill();

});

ctx.globalAlpha = 1;

}

// --------------------------------
// DRAW GAME
// --------------------------------

function draw() {

ctx.clearRect(0, 0, W, H);

drawBackground();

drawWind();

drawTargets();

drawLevers();

drawAperture();

drawWater();

drawParticles();

// Focus information

ctx.fillStyle = "#ffffff";

ctx.font = "bold 15px Arial";

ctx.textAlign = "left";

ctx.fillText("APERTURE ANGLE: " + Math.round(angle) + "°", 20, 25);

ctx.fillText("FOCUS: " + Math.round(focus) + "%", 20, 50);

ctx.fillText("MOMENTUM: " + Math.round(velocity), 20, 75);

// Focus meter

ctx.fillStyle = "#244b5c";

ctx.fillRect(20, 88, 140, 12);

ctx.fillStyle = "#4ee8dc";

ctx.fillRect(20, 88, focus * 1.4, 12);

// Capture flash

if (captureFlash > 0) {

    ctx.fillStyle = `rgba(255,255,255,${captureFlash * 0.35})`;

    ctx.fillRect(0, 0, W, H);

}

}

// --------------------------------
// WIN / LOSE
// --------------------------------

function endGame(won, message) {

gameRunning = false;

cancelAnimationFrame(animationId);

gameOverScreen.classList.remove("hidden");

document.getElementById("gameOverTitle").textContent =
    won ? "MISSION COMPLETE!" : "GAME OVER";

document.getElementById("gameOverText").textContent =
    message + " Final Score: " + score;

updateHUD();

}

// --------------------------------
// INITIALIZATION
// --------------------------------

// Initialize game
window.addEventListener("load", function () {
    setupLevel(1);
    draw();

    startBtn.addEventListener("click", function () {
        console.log("START BUTTON WORKING");
    });
});