/* =====================================================
   CALCULATOR APP - JAVASCRIPT
   Clean state management and input handling
   ===================================================== */

// ========== STATE ==========
const state = {
    tokens: [],
    currentInput: '0',
    justEvaluated: false,
    lastExpression: '',
    history: []
};

// ========== DOM CACHE ==========
const elements = {
    expressionDisplay: document.getElementById('expressionDisplay'),
    resultDisplay: document.getElementById('resultDisplay'),
    buttonsGrid: document.getElementById('buttonsGrid'),
    historyList: document.getElementById('historyList'),
    themeToggle: document.getElementById('themeToggle'),
    themeIcon: document.getElementById('themeIcon')
};

const operatorMap = {
    '×': '*',
    '÷': '/',
    '−': '-',
    '+': '+'
};

const displayMap = {
    '*': '×',
    '/': '÷',
    '-': '−',
    '+': '+'
};

// ========== INITIALIZATION ==========
initializeCalculator();

function initializeCalculator() {
    loadTheme();
    loadHistory();
    attachEventListeners();
    updateDisplay();
}

function attachEventListeners() {
    elements.buttonsGrid.addEventListener('click', (event) => {
        const button = event.target.closest('button');
        if (!button) return;

        const action = button.dataset.action;
        const value = button.dataset.value;

        if (button.classList.contains('btn-number') && value) {
            appendNumber(value);
            return;
        }

        switch (action) {
            case 'decimal':
                appendDecimal();
                break;
            case 'operator':
                chooseOperator(value);
                break;
            case 'clear':
                clearDisplay();
                break;
            case 'delete':
                deleteLast();
                break;
            case 'equals':
                calculate();
                break;
            case 'paren-open':
                appendOpenParen();
                break;
            case 'paren-close':
                appendCloseParen();
                break;
            case 'clear-history':
                clearHistory();
                break;
            default:
                break;
        }
    });

    elements.themeToggle.addEventListener('click', toggleTheme);
    document.addEventListener('keydown', handleKeyboardInput);
}

// ========== INPUT FUNCTIONS ==========

function appendNumber(number) {
    if (state.justEvaluated) {
        state.tokens = [];
        state.currentInput = '0';
        state.justEvaluated = false;
    }

    if (state.currentInput === '0' && number === '0') {
        updateDisplay();
        return;
    }

    if (state.currentInput === '0' && number !== '.') {
        state.currentInput = number;
    } else {
        const digitCount = state.currentInput.replace(/[^0-9]/g, '').length;
        if (digitCount < 16) {
            state.currentInput += number;
        }
    }

    updateDisplay();
}

function appendDecimal() {
    if (state.justEvaluated) {
        state.tokens = [];
        state.currentInput = '0';
        state.justEvaluated = false;
    }

    if (state.currentInput === '-') {
        state.currentInput = '-0.';
    } else if (!state.currentInput.includes('.')) {
        state.currentInput += '.';
    }

    updateDisplay();
}

function chooseOperator(operatorSymbol) {
    const operator = operatorMap[operatorSymbol];
    if (!operator) return;

    if (state.justEvaluated) {
        state.tokens = [state.currentInput];
        state.justEvaluated = false;
    }

    if (state.currentInput === '0' && state.tokens.length === 0 && operator === '-') {
        state.currentInput = '-';
        updateDisplay();
        return;
    }

    if (state.currentInput === '' && isOperatorToken(lastToken()) && state.tokens.length > 0) {
        state.tokens[state.tokens.length - 1] = operator;
        updateDisplay();
        return;
    }

    if (state.currentInput === '' && lastToken() === '(' && operator === '-') {
        state.currentInput = '-';
        updateDisplay();
        return;
    }

    if (state.currentInput !== '' && state.currentInput !== '-') {
        state.tokens.push(state.currentInput);
    }

    if (state.tokens.length === 0) {
        updateDisplay();
        return;
    }

    const last = lastToken();
    if (isOperatorToken(last)) {
        state.tokens[state.tokens.length - 1] = operator;
    } else if (last !== '(') {
        state.tokens.push(operator);
    }

    state.currentInput = '';
    updateDisplay();
}

function clearDisplay() {
    state.tokens = [];
    state.currentInput = '0';
    state.justEvaluated = false;
    state.lastExpression = '';
    updateDisplay();
}

function deleteLast() {
    if (state.justEvaluated) {
        clearDisplay();
        return;
    }

    if (state.currentInput) {
        if (state.currentInput.length <= 1 || state.currentInput === '-') {
            state.currentInput = '0';
        } else {
            state.currentInput = state.currentInput.slice(0, -1);
        }
        updateDisplay();
        return;
    }

    if (state.tokens.length > 0) {
        const last = state.tokens.pop();
        if (isNumberToken(last)) {
            state.currentInput = last.slice(0, -1) || '0';
        }
    }

    updateDisplay();
}

function calculate() {
    if (state.currentInput === '-' || state.currentInput === '') {
        updateDisplay();
        return;
    }

    const workingTokens = [...state.tokens];
    if (state.currentInput !== '') {
        workingTokens.push(state.currentInput);
    }

    while (workingTokens.length > 0 && isOperatorToken(workingTokens[workingTokens.length - 1])) {
        workingTokens.pop();
    }

    const expressionDisplay = tokensToDisplay(workingTokens);
    const evaluation = evaluateTokens(workingTokens);

    if (!evaluation.ok) {
        state.currentInput = 'Error';
        state.tokens = [];
        state.lastExpression = `${expressionDisplay} =`;
        state.justEvaluated = true;
        updateDisplay();
        return;
    }

    const formatted = formatNumber(evaluation.value);
    state.currentInput = formatted;
    state.tokens = [];
    state.lastExpression = `${expressionDisplay} =`;
    state.justEvaluated = true;
    addHistoryItem(expressionDisplay, formatted);
    updateDisplay();
}

// ========== PARENTHESES ==========

function appendOpenParen() {
    if (state.justEvaluated) {
        state.tokens = [];
        state.currentInput = '0';
        state.justEvaluated = false;
    }

    if (containsDigit(state.currentInput)) {
        state.tokens.push(state.currentInput);
        state.currentInput = '';
    }

    if (state.tokens.length > 0 && (isNumberToken(lastToken()) || lastToken() === ')')) {
        state.tokens.push('*');
    }

    state.tokens.push('(');
    updateDisplay();
}

function appendCloseParen() {
    if (state.justEvaluated) return;

    if (containsDigit(state.currentInput)) {
        state.tokens.push(state.currentInput);
        state.currentInput = '';
    }

    const balance = getParenBalance(state.tokens);
    if (balance > 0 && !isOperatorToken(lastToken()) && lastToken() !== '(') {
        state.tokens.push(')');
    }

    updateDisplay();
}

// ========== DISPLAY ==========

function updateDisplay() {
    if (state.justEvaluated && state.lastExpression) {
        elements.expressionDisplay.textContent = state.lastExpression;
    } else {
        elements.expressionDisplay.textContent = tokensToDisplay(state.tokens);
    }

    elements.resultDisplay.textContent = formatForDisplay(state.currentInput || '0');
}

function tokensToDisplay(tokens) {
    return tokens
        .map((token) => displayMap[token] || token)
        .join(' ');
}

// ========== EVALUATION ==========

function evaluateTokens(tokens) {
    if (tokens.length === 0) {
        return { ok: false, value: 0 };
    }

    const normalized = tokens.map((token, index) => {
        if (token === '-' && (index === 0 || isOperatorToken(tokens[index - 1]) || tokens[index - 1] === '(')) {
            return 'u-';
        }
        return token;
    });

    const output = [];
    const operators = [];

    for (const token of normalized) {
        if (isNumberToken(token)) {
            output.push(token);
            continue;
        }

        if (token === '(') {
            operators.push(token);
            continue;
        }

        if (token === ')') {
            while (operators.length > 0 && operators[operators.length - 1] !== '(') {
                output.push(operators.pop());
            }
            if (operators.length === 0) {
                return { ok: false, value: 0 };
            }
            operators.pop();
            continue;
        }

        if (isOperatorToken(token) || token === 'u-') {
            while (
                operators.length > 0 &&
                isHigherPrecedence(operators[operators.length - 1], token)
            ) {
                output.push(operators.pop());
            }
            operators.push(token);
        }
    }

    while (operators.length > 0) {
        const op = operators.pop();
        if (op === '(' || op === ')') {
            return { ok: false, value: 0 };
        }
        output.push(op);
    }

    const stack = [];
    for (const token of output) {
        if (isNumberToken(token)) {
            stack.push(parseFloat(token));
            continue;
        }

        if (token === 'u-') {
            if (stack.length < 1) return { ok: false, value: 0 };
            stack.push(-stack.pop());
            continue;
        }

        if (stack.length < 2) return { ok: false, value: 0 };
        const b = stack.pop();
        const a = stack.pop();

        if (token === '/' && b === 0) {
            return { ok: false, value: 0 };
        }

        const result = operate(a, b, token);
        stack.push(result);
    }

    if (stack.length !== 1 || Number.isNaN(stack[0])) {
        return { ok: false, value: 0 };
    }

    return { ok: true, value: stack[0] };
}

function operate(a, b, operator) {
    switch (operator) {
        case '+':
            return a + b;
        case '-':
            return a - b;
        case '*':
            return a * b;
        case '/':
            return a / b;
        default:
            return b;
    }
}

function isHigherPrecedence(opOnStack, incomingOp) {
    if (opOnStack === '(') return false;
    const precedence = { 'u-': 3, '*': 2, '/': 2, '+': 1, '-': 1 };
    const rightAssociative = { 'u-': true };
    const stackPrec = precedence[opOnStack] || 0;
    const incomingPrec = precedence[incomingOp] || 0;

    if (stackPrec > incomingPrec) return true;
    if (stackPrec === incomingPrec && !rightAssociative[incomingOp]) return true;
    return false;
}

// ========== HISTORY ==========

function addHistoryItem(expression, result) {
    if (!expression) return;
    state.history.unshift({ expression, result });
    state.history = state.history.slice(0, 10);
    saveHistory();
    renderHistory();
}

function renderHistory() {
    elements.historyList.innerHTML = '';

    if (state.history.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'history-empty';
        empty.textContent = 'No calculations yet';
        elements.historyList.appendChild(empty);
        return;
    }

    state.history.forEach((item) => {
        const li = document.createElement('li');
        li.className = 'history-item';
        li.innerHTML = `
            <span class="history-expression">${item.expression}</span>
            <span class="history-result">${item.result}</span>
        `;
        li.addEventListener('click', () => {
            state.currentInput = item.result;
            state.tokens = [];
            state.justEvaluated = true;
            state.lastExpression = `${item.expression} =`;
            updateDisplay();
        });
        elements.historyList.appendChild(li);
    });
}

function clearHistory() {
    state.history = [];
    saveHistory();
    renderHistory();
}

function loadHistory() {
    const stored = localStorage.getItem('calculator-history');
    state.history = stored ? JSON.parse(stored) : [];
    renderHistory();
}

function saveHistory() {
    localStorage.setItem('calculator-history', JSON.stringify(state.history));
}

// ========== THEME ==========

function toggleTheme() {
    const current = document.body.getAttribute('data-theme') || 'light';
    const next = current === 'light' ? 'dark' : 'light';
    document.body.setAttribute('data-theme', next);
    elements.themeIcon.textContent = next === 'dark' ? '🌙' : '☀️';
    localStorage.setItem('calculator-theme', next);
}

function loadTheme() {
    const stored = localStorage.getItem('calculator-theme') || 'light';
    document.body.setAttribute('data-theme', stored);
    elements.themeIcon.textContent = stored === 'dark' ? '🌙' : '☀️';
}

// ========== KEYBOARD SUPPORT ==========

function handleKeyboardInput(event) {
    const key = event.key;

    if (key >= '0' && key <= '9') {
        appendNumber(key);
        return;
    }

    if (key === '.') {
        appendDecimal();
        return;
    }

    if (key === '(') {
        appendOpenParen();
        return;
    }

    if (key === ')') {
        appendCloseParen();
        return;
    }

    if (key === 'Enter' || key === '=') {
        event.preventDefault();
        calculate();
        return;
    }

    if (key === 'Backspace') {
        deleteLast();
        return;
    }

    if (key === 'Delete' || key === 'Escape') {
        clearDisplay();
        return;
    }

    const operatorKeys = { '*': '×', '/': '÷', '-': '−', '+': '+' };
    if (operatorKeys[key]) {
        chooseOperator(operatorKeys[key]);
    }
}

// ========== HELPERS ==========

function lastToken() {
    return state.tokens[state.tokens.length - 1];
}

function isOperatorToken(token) {
    return ['+', '-', '*', '/'].includes(token);
}

function isNumberToken(token) {
    return typeof token === 'string' && /^-?\d+(\.\d+)?$/.test(token);
}

function containsDigit(value) {
    return /\d/.test(value);
}

function getParenBalance(tokens) {
    return tokens.reduce((balance, token) => {
        if (token === '(') return balance + 1;
        if (token === ')') return balance - 1;
        return balance;
    }, 0);
}

function formatNumber(value) {
    if (!Number.isFinite(value)) return 'Error';
    const abs = Math.abs(value);

    if ((abs > 0 && abs < 1e-7) || abs >= 1e12) {
        return value.toExponential(6).replace(/\.0+e/, 'e');
    }

    const rounded = parseFloat(value.toFixed(10));
    return rounded.toString();
}

function formatForDisplay(value) {
    if (value === 'Error') return value;
    if (value.length <= 14) return value;
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return 'Error';
    return numeric.toExponential(6).replace(/\.0+e/, 'e');
}
