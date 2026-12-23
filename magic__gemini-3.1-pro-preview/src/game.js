const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const UI = {
    score: document.getElementById('score'),
    health: document.getElementById('health'),
    startScreen: document.getElementById('start-screen'),
    gameOverScreen: document.getElementById('game-over'),
    finalScore: document.getElementById('final-score'),
    startBtn: document.getElementById('start-btn'),
    restartBtn: document.getElementById('restart-btn')
};

let gameState = 'START'; // START, PLAYING, GAMEOVER
let score = 0;
let baseSpeed = 10;
let roadOffset = 0;

const keys = {};
window.addEventListener('keydown', e => keys[e.code] = true);
window.addEventListener('keyup', e => keys[e.code] = false);

class PelicanBiker {
    constructor() {
        this.x = canvas.width / 2;
        this.y = canvas.height - 150;
        this.width = 40;
        this.height = 80;
        this.speed = 7;
        this.health = 100;
        this.attacking = 0;
        this.attackDir = 1; // 1 for right, -1 for left
        this.velX = 0;
        this.invulnerable = 0;
    }

    update() {
        if (this.invulnerable > 0) this.invulnerable--;

        // Movement
        if ((keys['ArrowLeft'] || keys['KeyA']) && this.x > 150) this.velX -= 1;
        if ((keys['ArrowRight'] || keys['KeyD']) && this.x < canvas.width - 150) this.velX += 1;
        
        this.velX *= 0.8; // friction
        this.x += this.velX;

        // Speed control
        if (keys['ArrowUp'] || keys['KeyW']) baseSpeed = Math.min(baseSpeed + 0.2, 20);
        else if (keys['ArrowDown'] || keys['KeyS']) baseSpeed = Math.max(baseSpeed - 0.5, 5);
        else baseSpeed = baseSpeed > 10 ? baseSpeed - 0.1 : (baseSpeed < 10 ? baseSpeed + 0.1 : 10);

        // Combat
        if (keys['Space'] && this.attacking <= 0) {
            this.attacking = 15; // Attack frames
            this.attackDir = this.velX < 0 ? -1 : 1; // Attack in direction of slight movement, or right by default
            if (Math.abs(this.velX) < 0.5) this.attackDir = (Math.random() > 0.5) ? 1 : -1;
        }
        if (this.attacking > 0) this.attacking--;
    }

    draw(ctx) {
        if (this.invulnerable > 0 && Math.floor(Date.now() / 100) % 2 === 0) return; // Blink

        ctx.save();
        ctx.translate(this.x, this.y);
        // Tilt
        ctx.rotate(this.velX * 0.05);

        // Bike Body
        ctx.fillStyle = '#111';
        ctx.fillRect(-15, -30, 30, 60);
        
        // Bike Tires
        ctx.fillStyle = '#000';
        ctx.fillRect(-10, -45, 20, 15);
        ctx.fillRect(-12, 30, 24, 15);

        // Pelican Body (White)
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 25, 0, 0, Math.PI * 2);
        ctx.fill();

        // Pelican Beak (Orange)
        ctx.fillStyle = '#ff9800';
        ctx.beginPath();
        ctx.moveTo(0, -20);
        ctx.lineTo(-5, -40);
        ctx.lineTo(5, -40);
        ctx.fill();
        
        // Attack Animation
        if (this.attacking > 0) {
            ctx.fillStyle = '#ffeb3b';
            ctx.beginPath();
            if (this.attackDir === 1) {
                // Swing right
                ctx.moveTo(15, -10);
                ctx.lineTo(60, -30 + (15 - this.attacking) * 4);
                ctx.lineTo(60, -10 + (15 - this.attacking) * 4);
            } else {
                // Swing left
                ctx.moveTo(-15, -10);
                ctx.lineTo(-60, -30 + (15 - this.attacking) * 4);
                ctx.lineTo(-60, -10 + (15 - this.attacking) * 4);
            }
            ctx.fill();
        }

        ctx.restore();
    }
}

class Rival {
    constructor(x, speedOffset) {
        this.x = x;
        this.y = -100;
        this.width = 40;
        this.height = 80;
        this.speedOffset = speedOffset; // Relative to baseSpeed
        this.health = 20;
        this.state = 'riding'; // riding, crashing
        this.crashVelX = 0;
        this.crashVelY = 0;
        this.color = ['#e91e63', '#9c27b0', '#3f51b5', '#00bcd4'][Math.floor(Math.random() * 4)];
    }

    update() {
        if (this.state === 'riding') {
            this.y += baseSpeed - this.speedOffset;
            
            // Simple AI: swerve slightly
            this.x += Math.sin(this.y * 0.01) * 1.5;

            // Attack player if close
            if (Math.abs(this.y - player.y) < 50 && Math.abs(this.x - player.x) < 60) {
                if (Math.random() < 0.05 && player.invulnerable <= 0) {
                    player.health -= 10;
                    player.invulnerable = 30;
                    player.velX = this.x < player.x ? 5 : -5;
                }
            }
        } else if (this.state === 'crashing') {
            this.x += this.crashVelX;
            this.y += this.crashVelY + (baseSpeed * 0.5);
            this.crashVelX *= 0.95;
            this.crashVelY *= 0.95;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        
        if (this.state === 'crashing') {
            ctx.rotate((this.x + this.y) * 0.1);
            ctx.globalAlpha = 0.5;
        }

        // Bike Body
        ctx.fillStyle = '#222';
        ctx.fillRect(-12, -25, 24, 50);
        
        // Rider
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, 15, 20, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

class Obstacle {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type; // 'oil', 'rock', 'car'
        this.width = type === 'car' ? 60 : 30;
        this.height = type === 'car' ? 100 : 30;
    }
    
    update() {
        this.y += baseSpeed;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        if (this.type === 'oil') {
            ctx.fillStyle = '#111';
            ctx.beginPath();
            ctx.ellipse(0, 0, 25, 15, 0, 0, Math.PI*2);
            ctx.fill();
        } else if (this.type === 'rock') {
            ctx.fillStyle = '#795548';
            ctx.beginPath();
            ctx.moveTo(0, -15);
            ctx.lineTo(20, 15);
            ctx.lineTo(-20, 15);
            ctx.fill();
        } else if (this.type === 'car') {
            ctx.fillStyle = '#ffc107';
            ctx.fillRect(-30, -50, 60, 100);
            ctx.fillStyle = '#333';
            ctx.fillRect(-25, -30, 50, 20); // windshield
        }
        ctx.restore();
    }
}

let player;
let rivals = [];
let obstacles = [];
let particles = [];

function init() {
    player = new PelicanBiker();
    rivals = [];
    obstacles = [];
    particles = [];
    score = 0;
    baseSpeed = 10;
    gameState = 'PLAYING';
    UI.startScreen.classList.add('hidden');
    UI.gameOverScreen.classList.add('hidden');
}

function spawnEntities() {
    if (Math.random() < 0.03) {
        rivals.push(new Rival(150 + Math.random() * (canvas.width - 300), Math.random() * 5 + 5));
    }
    if (Math.random() < 0.02) {
        const types = ['oil', 'rock', 'car'];
        obstacles.push(new Obstacle(150 + Math.random() * (canvas.width - 300), -100, types[Math.floor(Math.random()*types.length)]));
    }
}

function checkCollisions() {
    const hitbox = 30;

    // Player attack vs Rivals
    if (player.attacking > 0) {
        const attackX = player.attackDir === 1 ? player.x + 40 : player.x - 40;
        rivals.forEach(r => {
            if (r.state === 'riding' && Math.abs(r.x - attackX) < 40 && Math.abs(r.y - player.y) < 50) {
                r.state = 'crashing';
                r.crashVelX = player.attackDir * 10;
                r.crashVelY = -5;
                score += 100;
                createParticles(r.x, r.y, '#fff');
            }
        });
    }

    // Player vs Rivals (bump)
    rivals.forEach(r => {
        if (r.state === 'riding' && Math.abs(r.x - player.x) < hitbox && Math.abs(r.y - player.y) < hitbox * 1.5) {
            player.velX = (player.x - r.x) * 0.5;
            r.x -= player.velX;
            baseSpeed *= 0.9;
        }
    });

    // Player vs Obstacles
    obstacles.forEach(o => {
        if (Math.abs(o.x - player.x) < (o.width/2 + hitbox/2) && Math.abs(o.y - player.y) < (o.height/2 + hitbox/2)) {
            if (o.type === 'oil') {
                player.velX += (Math.random() - 0.5) * 20;
            } else if (player.invulnerable <= 0) {
                player.health -= 20;
                player.invulnerable = 60;
                baseSpeed = 5;
                createParticles(player.x, player.y, '#ff5252');
            }
        }
    });
}

function createParticles(x, y, color) {
    for (let i = 0; i < 15; i++) {
        particles.push({
            x: x, y: y,
            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() - 0.5) * 10,
            life: 30,
            color: color
        });
    }
}

function drawRoad(ctx) {
    // Road surface
    ctx.fillStyle = '#444';
    ctx.fillRect(100, 0, canvas.width - 200, canvas.height);
    
    // Shoulders
    ctx.fillStyle = '#8bc34a';
    ctx.fillRect(0, 0, 100, canvas.height);
    ctx.fillRect(canvas.width - 100, 0, 100, canvas.height);
    
    // Rumble strips
    ctx.fillStyle = '#d32f2f';
    for (let i = -100; i < canvas.height; i += 40) {
        if (Math.floor((i + roadOffset) / 40) % 2 === 0) {
            ctx.fillRect(90, i + (roadOffset % 40), 10, 40);
            ctx.fillRect(canvas.width - 100, i + (roadOffset % 40), 10, 40);
        } else {
            ctx.fillStyle = '#fff';
            ctx.fillRect(90, i + (roadOffset % 40), 10, 40);
            ctx.fillRect(canvas.width - 100, i + (roadOffset % 40), 10, 40);
            ctx.fillStyle = '#d32f2f';
        }
    }

    // Center lines
    ctx.fillStyle = '#ffeb3b';
    for (let i = -100; i < canvas.height; i += 80) {
        ctx.fillRect(canvas.width/2 - 5, i + (roadOffset % 80), 10, 40);
    }
}

function update() {
    if (gameState !== 'PLAYING') return;

    roadOffset += baseSpeed;
    score += Math.floor(baseSpeed / 10);
    
    player.update();
    spawnEntities();
    checkCollisions();

    rivals.forEach(r => r.update());
    obstacles.forEach(o => o.update());
    
    // Update particles
    particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
    });

    // Cleanup
    rivals = rivals.filter(r => r.y < canvas.height + 100 && r.y > -200);
    obstacles = obstacles.filter(o => o.y < canvas.height + 100);
    particles = particles.filter(p => p.life > 0);

    // Update UI
    UI.score.innerText = `Score: ${score}`;
    UI.health.innerText = `Health: ${player.health}%`;

    if (player.health <= 0) {
        gameState = 'GAMEOVER';
        UI.gameOverScreen.classList.remove('hidden');
        UI.finalScore.innerText = score;
    }
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    drawRoad(ctx);
    
    obstacles.forEach(o => o.draw(ctx));
    rivals.forEach(r => r.draw(ctx));
    
    if (gameState === 'PLAYING' || gameState === 'GAMEOVER') {
        player.draw(ctx);
    }

    // Draw particles
    particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life / 30;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI*2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
    });
}

function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
}

UI.startBtn.addEventListener('click', init);
UI.restartBtn.addEventListener('click', init);

// Initial render
drawRoad(ctx);
loop();