/**
 * 幾何華容道 - 終極 AI 運算版
 * 特性：後台自動計算最優解 (BFS)、響應式、拖曳優化
 */

const board = document.getElementById('board');
const stepDisplay = document.getElementById('stepCount');
const winModal = document.getElementById('winModal');
const finalStepsDisplay = document.getElementById('finalSteps');
const finalDiffDisplay = document.getElementById('finalDiff');
const difficultySelect = document.getElementById('difficultySelect');

// 狀態顯示區 (新增)
let solverStatusDiv = null;

const ROWS = 6;
const COLS = 4;
let GRID_SIZE = 0;

let blocks = [];
let steps = 0;
let historyStack = [];
let currentDifficulty = 'hard';

// --- 解答系統變數 ---
let generatedPath = []; // 備案：洗牌生成的路徑 (很長)
let optimalPath = null; // 最佳解：AI 算出來的最短路徑
let isSolving = false;  // 是否正在播放解答
let solverInterval = null; // AI 計算器的計時器

// ==========================================
// 1. 關卡模板
// ==========================================
const levelTemplates = {
    easy: [
        [ 
            { type: 'hero', w: 2, h: 2, x: 1, y: 4 },
            { type: 'tall', w: 1, h: 2, x: 0, y: 0 },
            { type: 'tall', w: 1, h: 2, x: 3, y: 0 },
            { type: 'wide', w: 2, h: 1, x: 1, y: 0 }, 
            { type: 'small', w: 1, h: 1, x: 0, y: 2 },
            { type: 'small', w: 1, h: 1, x: 1, y: 2 },
            { type: 'small', w: 1, h: 1, x: 2, y: 2 },
            { type: 'small', w: 1, h: 1, x: 3, y: 2 },
            { type: 'small', w: 1, h: 1, x: 0, y: 3 },
            { type: 'small', w: 1, h: 1, x: 3, y: 3 },
        ],
        [
            { type: 'hero', w: 2, h: 2, x: 1, y: 4 },
            { type: 'tall', w: 1, h: 2, x: 0, y: 0 },
            { type: 'tall', w: 1, h: 2, x: 3, y: 0 },
            { type: 'wide', w: 2, h: 1, x: 1, y: 1 },
            { type: 'small', w: 1, h: 1, x: 1, y: 0 },
            { type: 'small', w: 1, h: 1, x: 2, y: 0 },
            { type: 'small', w: 1, h: 1, x: 0, y: 3 },
            { type: 'small', w: 1, h: 1, x: 3, y: 3 },
        ]
    ],
    hard: [
        [
            { type: 'hero', w: 2, h: 2, x: 1, y: 4 },
            { type: 'tall', w: 1, h: 2, x: 0, y: 0 },
            { type: 'tall', w: 1, h: 2, x: 3, y: 0 },
            { type: 'wide', w: 2, h: 1, x: 1, y: 0 },
            { type: 'wide', w: 2, h: 1, x: 1, y: 1 },
            { type: 'tall', w: 1, h: 2, x: 0, y: 2 },
            { type: 'tall', w: 1, h: 2, x: 3, y: 2 },
            { type: 'small', w: 1, h: 1, x: 1, y: 2 },
            { type: 'small', w: 1, h: 1, x: 2, y: 2 },
            { type: 'small', w: 1, h: 1, x: 0, y: 4 },
            { type: 'small', w: 1, h: 1, x: 3, y: 4 }
        ],
        [
            { type: 'hero', w: 2, h: 2, x: 1, y: 4 },
            { type: 'tall', w: 1, h: 2, x: 0, y: 1 },
            { type: 'tall', w: 1, h: 2, x: 3, y: 1 },
            { type: 'tall', w: 1, h: 2, x: 1, y: 0 },
            { type: 'tall', w: 1, h: 2, x: 2, y: 0 }, 
            { type: 'small', w: 1, h: 1, x: 0, y: 0 },
            { type: 'small', w: 1, h: 1, x: 3, y: 0 },
            { type: 'small', w: 1, h: 1, x: 0, y: 3 },
            { type: 'small', w: 1, h: 1, x: 3, y: 3 },
            { type: 'small', w: 1, h: 1, x: 1, y: 3 },
            { type: 'small', w: 1, h: 1, x: 2, y: 3 }
        ]
    ]
};

// ==========================================
// 2. 初始化與生成
// ==========================================

function calculateGridSize() {
    const screenWidth = window.innerWidth - 30; 
    const screenHeight = window.innerHeight - 240; // 留多一點空間給 AI 狀態列
    const sizeByWidth = Math.floor(screenWidth / COLS);
    const sizeByHeight = Math.floor(screenHeight / ROWS);
    GRID_SIZE = Math.min(sizeByWidth, sizeByHeight, 100);
    board.style.width = (GRID_SIZE * COLS) + 'px';
    board.style.height = (GRID_SIZE * ROWS) + 'px';
}

function startGame() {
    // 停止之前的運算
    if (solverInterval) clearInterval(solverInterval);
    if (isSolving) return;

    calculateGridSize();
    const diff = difficultySelect.value; 
    currentDifficulty = diff === 'easy' ? "簡單" : "困難";
    const templates = levelTemplates[diff];
    
    // 困難模式洗 500 步，簡單洗 60 步
    const shuffleSteps = diff === 'easy' ? 60 : 500;

    let hero;
    let isValidLevel = false;
    let retryCount = 0;
    let tempPath = [];

    // 1. 生成合法關卡 (保證曹操在上面)
    do {
        const template = templates[Math.floor(Math.random() * templates.length)];
        blocks = JSON.parse(JSON.stringify(template));
        tempPath = shuffleBoard(shuffleSteps); // 取得洗牌路徑(倒序)
        hero = blocks.find(b => b.type === 'hero');
        
        if (hero.y < 3) isValidLevel = true;
        else {
            retryCount++;
            if (retryCount > 50 && hero.y < 4) isValidLevel = true;
        }
    } while (!isValidLevel && retryCount < 100);

    // 2. 準備備用方案
    // generatedPath 是 [起點, ... , 終點]
    generatedPath = tempPath.reverse();
    optimalPath = null; // 清空最佳解

    // 3. 重置遊戲狀態
    historyStack = [JSON.parse(JSON.stringify(blocks))];
    steps = 0;
    updateUI();
    renderBoard();
    winModal.style.display = 'none';
    removeSolvingOverlay();

    // 4. --- 關鍵：啟動後台 AI 運算 ---
    initSolverUI();
    startBackgroundSolver(blocks); // 把當前盤面丟給 AI
}

// ==========================================
// 3. AI 後台運算核心 (BFS)
// ==========================================

function startBackgroundSolver(initialBlocks) {
    updateSolverStatus("🤖 AI 運算中...", "processing");

    // 狀態壓縮：將 blocks 轉換成字串 id，避免重複計算
    // BFS 佇列：每個元素是 { blocks: Array, path: Array }
    // 注意：為了省記憶體，path 我們可以只存 "每一步的盤面簽章" 或 "操作指令"
    // 但為了實作簡單，我們這裡存完整的 blocks 鏈 (效能會稍差但邏輯清晰)
    
    // 優化：只存 { signature, parentSignature, blocks }，最後回溯路徑
    let queue = [ { blocks: JSON.parse(JSON.stringify(initialBlocks)), parent: null } ];
    let visited = new Set();
    visited.add(getGridSignature(initialBlocks));
    
    let iterations = 0;
    const startTime = Date.now();
    const maxTime = 20000; // 最多算 20 秒，算不出來就放棄
    
    // 使用 setInterval 模擬後台執行緒，避免卡死 UI
    solverInterval = setInterval(() => {
        // 每次執行 300 個狀態檢查，然後休息一下讓瀏覽器渲染
        const batchSize = 300; 
        
        for (let k = 0; k < batchSize; k++) {
            if (queue.length === 0) {
                // 找不到解 (理論上不可能，因為是洗出來的)
                clearInterval(solverInterval);
                updateSolverStatus("⚠️ AI 盡力了 (使用備案)", "warning");
                return;
            }

            // 取出佇列第一個 (BFS)
            const current = queue.shift();
            
            // 1. 檢查是否勝利
            const hero = current.blocks.find(b => b.type === 'hero');
            if (hero.x === 1 && hero.y === 4) {
                // 找到了！回溯路徑
                reconstructPath(current);
                clearInterval(solverInterval);
                return;
            }

            // 2. 超時保護
            if (Date.now() - startTime > maxTime) {
                clearInterval(solverInterval);
                updateSolverStatus("⚠️ 計算逾時 (使用備案)", "warning");
                return;
            }

            // 3. 產生所有可能的下一步
            const nextMoves = generateAllNextMoves(current.blocks);

            for (let nextBlocks of nextMoves) {
                const sig = getGridSignature(nextBlocks);
                if (!visited.has(sig)) {
                    visited.add(sig);
                    queue.push({ blocks: nextBlocks, parent: current });
                }
            }

            iterations++;
        }
        
        // 更新 UI 顯示進度
        if(iterations % 1000 === 0) {
            // 計算大概的深度或狀態數
             updateSolverStatus(`🤖 分析中... (${iterations} 狀態)`, "processing");
        }

    }, 10); // 每 10ms 執行一次 batch
}

// 回溯最佳路徑
function reconstructPath(node) {
    let path = [];
    let curr = node;
    while (curr !== null) {
        path.push(curr.blocks);
        curr = curr.parent;
    }
    // 因為是從終點回溯到起點，所以要反轉
    optimalPath = path.reverse();
    updateSolverStatus(`✨ 最佳解已就緒 (${optimalPath.length - 1} 步)`, "success");
}

// 產生所有合法移動 (純邏輯運算，不操作 DOM)
function generateAllNextMoves(currentBlocks) {
    let moves = [];
    currentBlocks.forEach((block, index) => {
        const directions = [{dx:0, dy:-1}, {dx:0, dy:1}, {dx:-1, dy:0}, {dx:1, dy:0}];
        
        directions.forEach(dir => {
            const tx = block.x + dir.dx;
            const ty = block.y + dir.dy;
            
            // 使用純數據碰撞檢測
            if (checkCollisionPure(currentBlocks, block, tx, ty, index)) {
                // 建立新的狀態
                let newBlocks = JSON.parse(JSON.stringify(currentBlocks));
                newBlocks[index].x = tx;
                newBlocks[index].y = ty;
                moves.push(newBlocks);
            }
        });
    });
    return moves;
}

// 純數據碰撞檢測 (不依賴 GRID_SIZE 或 DOM)
function checkCollisionPure(allBlocks, currentBlock, tx, ty, selfIndex) {
    // 1. 邊界
    if (tx < 0 || tx + currentBlock.w > COLS) return false;
    if (ty < 0 || ty + currentBlock.h > ROWS) return false;

    // 2. 與其他方塊碰撞
    for (let i = 0; i < allBlocks.length; i++) {
        if (i === selfIndex) continue;
        const other = allBlocks[i];
        if (tx < other.x + other.w &&
            tx + currentBlock.w > other.x &&
            ty < other.y + other.h &&
            ty + currentBlock.h > other.y) {
            return false;
        }
    }
    return true;
}

// 產生盤面簽章 (Hash)
function getGridSignature(blocksData) {
    let grid = Array(ROWS).fill().map(() => Array(COLS).fill('.'));
    // 為了讓相同形狀的方塊可互換 (減少狀態空間)，我們只標記類型
    // 但華容道每個方塊其實是獨特的(例如五虎將)，標準解法通常視為不同
    // 這裡我們簡化：類型 + 索引混合簽章會最準確，但狀態多；
    // 為了效能，我們用類型標記：
    blocksData.forEach(b => {
        let char = b.type[0].toUpperCase(); // 'H', 'T', 'W', 'S'
        for(let i=0; i<b.w; i++) {
            for(let j=0; j<b.h; j++) {
                grid[b.y + j][b.x + i] = char;
            }
        }
    });
    return grid.map(row => row.join('')).join('');
}

// UI 輔助
function initSolverUI() {
    if (!solverStatusDiv) {
        solverStatusDiv = document.createElement('div');
        solverStatusDiv.id = 'solver-status';
        solverStatusDiv.style.cssText = "margin-top:10px; font-size:14px; font-weight:bold; color:#aaa; min-height:20px;";
        document.querySelector('.game-container').appendChild(solverStatusDiv);
    }
    solverStatusDiv.innerText = "";
    solverStatusDiv.className = "";
}

function updateSolverStatus(text, type) {
    if (!solverStatusDiv) return;
    solverStatusDiv.innerText = text;
    if (type === "success") solverStatusDiv.style.color = "#2ecc71"; // 綠色
    else if (type === "processing") solverStatusDiv.style.color = "#f1c40f"; // 黃色
    else solverStatusDiv.style.color = "#e74c3c"; // 紅色
}


// ==========================================
// 4. 洗牌與基礎邏輯 (保留)
// ==========================================

function shuffleBoard(stepsToShuffle) {
    let lastMove = { index: -1, dx: 0, dy: 0 }; 
    let pathRecord = []; 
    pathRecord.push(JSON.parse(JSON.stringify(blocks)));

    for (let i = 0; i < stepsToShuffle; i++) {
        let possibleMoves = [];
        blocks.forEach((block, index) => {
            [{dx:0, dy:-1}, {dx:0, dy:1}, {dx:-1, dy:0}, {dx:1, dy:0}].forEach(dir => {
                if (index === lastMove.index && dir.dx === -lastMove.dx && dir.dy === -lastMove.dy) return;
                if (checkCollisionPure(blocks, block, block.x + dir.dx, block.y + dir.dy, index)) {
                    possibleMoves.push({ index, dx: dir.dx, dy: dir.dy });
                }
            });
        });
        if (possibleMoves.length === 0) break;
        const move = possibleMoves[Math.floor(Math.random() * possibleMoves.length)];
        blocks[move.index].x += move.dx;
        blocks[move.index].y += move.dy;
        lastMove = { index: move.index, dx: move.dx, dy: move.dy };
        pathRecord.push(JSON.parse(JSON.stringify(blocks)));
    }
    return pathRecord;
}

// ==========================================
// 5. 解答播放 (修改版：優先使用 AI 最佳解)
// ==========================================

function showSolution() {
    if (isSolving) return;
    if (!confirm("確定要看解答嗎？進度將會重置。")) return;

    // --- 決策：用哪個解答？ ---
    let finalPath = [];
    if (optimalPath) {
        finalPath = optimalPath;
        console.log("使用 AI 最佳路徑");
    } else {
        finalPath = generatedPath; // 備案 (優化後的洗牌路徑)
        // 為了讓備案也不要太笨，這裡可以再跑一次簡單的 optimizePath (去迴圈)
        finalPath = simplePathOptimizer(finalPath);
        console.log("AI 尚未算完，使用備用路徑");
    }

    blocks = JSON.parse(JSON.stringify(finalPath[0]));
    steps = 0;
    renderBoard();
    updateUI();
    isSolving = true;
    addSolvingOverlay();
    
    // 顯示播放中狀態
    const overlayText = document.querySelector('.solving-text');
    if (overlayText) overlayText.innerHTML = `🎬 演示中... (共 ${finalPath.length} 步)`;

    let stepIndex = 0;
    const interval = setInterval(() => {
        if (!isSolving) {
            clearInterval(interval);
            removeSolvingOverlay();
            return;
        }

        stepIndex++;
        if (stepIndex >= finalPath.length) {
            finishSolution(interval);
            return;
        }

        blocks = JSON.parse(JSON.stringify(finalPath[stepIndex]));
        steps = stepIndex;
        updateUI();
        renderBoard();

        const hero = blocks.find(b => b.type === 'hero');
        if (hero.x === 1 && hero.y === 4) {
            finishSolution(interval);
        }
    }, 180); // 稍微加快速度
}

// 簡單去迴圈優化 (給備案路徑用)
function simplePathOptimizer(path) {
    let optimized = [path[0]];
    let curr = 0;
    while(curr < path.length - 1) {
        let shortcut = -1;
        // 往前找看有沒有重複的狀態
        for(let i = path.length - 1; i > curr; i--) {
            if (getGridSignature(path[curr]) === getGridSignature(path[i])) {
                shortcut = i;
                break;
            }
        }
        if (shortcut !== -1) curr = shortcut;
        else curr++;
        optimized.push(path[curr]);
    }
    return optimized;
}

function finishSolution(interval) {
    clearInterval(interval);
    isSolving = false;
    removeSolvingOverlay();
    renderBoard();
    setTimeout(() => {
        finalStepsDisplay.innerText = steps;
        finalDiffDisplay.innerText = optimalPath ? "AI 最優解" : "機器人代打";
        winModal.style.display = 'flex';
    }, 300);
}

// ==========================================
// 6. UI 與 事件綁定 (保持不變)
// ==========================================

function updateUI() { stepDisplay.innerText = steps; }

function renderBoard() {
    const overlay = document.getElementById('solving-overlay');
    board.innerHTML = ''; 
    if(overlay) board.appendChild(overlay); 

    blocks.forEach((block, index) => {
        const div = document.createElement('div');
        div.className = `block ${block.type}`;
        updateBlockCSS(div, block);
        if (!isSolving) setupDragEvents(div, index);
        board.appendChild(div);
    });
}

function updateBlockCSS(div, block) {
    div.style.width = (block.w * GRID_SIZE) + 'px';
    div.style.height = (block.h * GRID_SIZE) + 'px';
    div.style.left = (block.x * GRID_SIZE) + 'px';
    div.style.top = (block.y * GRID_SIZE) + 'px';
    div.style.transform = 'scale(0.92)';
}

function setupDragEvents(div, index) {
    let startX = 0, startY = 0;
    let isDragging = false;
    let direction = null; 

    div.onpointerdown = function(e) {
        e.preventDefault();
        div.setPointerCapture(e.pointerId);
        isDragging = true;
        div.classList.add('dragging');
        startX = e.clientX;
        startY = e.clientY;
        direction = null;
    };

    div.onpointermove = function(e) {
        if (!isDragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        if (!direction) {
            if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 5) direction = 'horizontal';
            else if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 5) direction = 'vertical';
        }

        if (direction === 'horizontal') {
            const moveX = clamp(dx, -GRID_SIZE, GRID_SIZE);
            div.style.transform = `translate(${moveX}px, 0) scale(0.96)`;
        } else if (direction === 'vertical') {
            const moveY = clamp(dy, -GRID_SIZE, GRID_SIZE);
            div.style.transform = `translate(0, ${moveY}px) scale(0.96)`;
        }
    };

    div.onpointerup = function(e) {
        if (!isDragging) return;
        isDragging = false;
        div.releasePointerCapture(e.pointerId);
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        const threshold = GRID_SIZE / 2;
        let success = false;
        if (direction === 'horizontal') {
            if (dx > threshold) success = tryMoveSingleDirection(index, 1, 0, true);
            else if (dx < -threshold) success = tryMoveSingleDirection(index, -1, 0, true);
        } else if (direction === 'vertical') {
            if (dy > threshold) success = tryMoveSingleDirection(index, 0, 1, true);
            else if (dy < -threshold) success = tryMoveSingleDirection(index, 0, -1, true);
        }
        if (!success) {
            div.classList.remove('dragging');
            void div.offsetHeight;
            div.style.transform = 'scale(0.92)';
        } else div.classList.remove('dragging');
        direction = null;
    };
}

function tryMoveSingleDirection(index, dx, dy, isInstant = false) {
    const block = blocks[index];
    const newX = block.x + dx;
    const newY = block.y + dy;
    if (checkCollisionPure(blocks, block, newX, newY, index)) {
        if (!isSolving) saveHistory();
        block.x = newX;
        block.y = newY;
        steps++;
        updateUI();
        const div = board.children[index];
        if (isInstant) {
             div.style.transition = 'none';
             updateBlockCSS(div, block);
             void div.offsetHeight;
             div.style.transition = '';
        } else updateBlockCSS(div, block);
        
        // 玩家移動時，檢查是否贏了 (AI 算出的最佳解可能已經失效，所以這裡也可以考慮重新觸發 AI，但為了效能先不重新觸發)
        const hero = blocks.find(b => b.type === 'hero');
        if (hero.x === 1 && hero.y === 4) {
            setTimeout(() => {
                finalStepsDisplay.innerText = steps;
                finalDiffDisplay.innerText = currentDifficulty;
                winModal.style.display = 'flex';
                if(solverInterval) clearInterval(solverInterval); // 玩家贏了就停止 AI
            }, 300);
        }
        return true;
    }
    return false;
}

function clamp(val, min, max) { return Math.min(Math.max(val, min), max); }
function saveHistory() {
    if(historyStack.length > 500) historyStack.shift();
    historyStack.push(JSON.parse(JSON.stringify(blocks)));
}
function undo() {
    if (isSolving || historyStack.length === 0) return;
    blocks = historyStack.pop();
    steps--;
    updateUI();
    renderBoard();
}
function resetCurrentGame() {
    if (isSolving) return;
    if (historyStack.length > 0 && confirm("重置本局？")) {
        blocks = JSON.parse(JSON.stringify(historyStack[0]));
        steps = 0;
        historyStack = [JSON.parse(JSON.stringify(blocks))]; 
        updateUI();
        renderBoard();
        // 重置時，重新啟動 AI 運算 (因為可能玩家之前已經打亂了)
        if(solverInterval) clearInterval(solverInterval);
        startBackgroundSolver(blocks);
    }
}
function closeModal() {
    winModal.style.display = 'none';
    startGame(); 
}
function addSolvingOverlay() {
    let overlay = document.getElementById('solving-overlay');
    if(!overlay) { 
        overlay = document.createElement('div');
        overlay.id = 'solving-overlay';
        overlay.className = 'solving-mask';
        overlay.innerHTML = '<div class="solving-text">🤖 機器人演示中...</div>';
        board.appendChild(overlay);
    }
    overlay.style.display = 'flex';
}
function removeSolvingOverlay() {
    const overlay = document.getElementById('solving-overlay');
    if (overlay) overlay.style.display = 'none';
}
window.addEventListener('resize', () => { calculateGridSize(); renderBoard(); });

// 啟動
startGame();