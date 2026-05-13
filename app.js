const form = document.getElementById("payment-form");
const timeline = document.getElementById("timeline");
const journalBody = document.getElementById("journal-body");
const statusTitle = document.getElementById("status-title");
const statusBadge = document.getElementById("status-badge");
const signatureTitle = document.getElementById("signature-title");
const signatureBadge = document.getElementById("signature-badge");
const hashPreview = document.getElementById("hash-preview");
const signatureLegitimacy = document.getElementById("signature-legitimacy");
const riskScore = document.getElementById("risk-score");
const riskMeter = document.getElementById("risk-meter");
const riskBreakdown = document.getElementById("risk-breakdown");
const riskLevelText = document.getElementById("risk-level-text");
const processingTime = document.getElementById("processing-time");
const originalDataHashField = document.getElementById("original-data-hash");
const signatureField = document.getElementById("signature");
const senderSelect = document.getElementById("sender");
const receiverSelect = document.getElementById("receiver");
const senderBalance = document.getElementById("sender-balance");
const senderStatus = document.getElementById("sender-status");
const receiverBalance = document.getElementById("receiver-balance");
const receiverStatus = document.getElementById("receiver-status");
const errorBox = document.getElementById("error-box");
const errorList = document.getElementById("error-list");

const journal = [];
const companies = [
  {
    id: "alfa",
    name: 'ООО "Альфа Логистика"',
    inn: "7708123456",
    account: "40702810900000012345",
    balance: 980000,
    blocked: false,
  },
  {
    id: "vector",
    name: 'ООО "Вектор Снабжение"',
    inn: "7810456123",
    account: "40702810400000054321",
    balance: 420000,
    blocked: false,
  },
  {
    id: "forum",
    name: 'ООО "Форум Трейд"',
    inn: "7722334455",
    account: "40702810000000098765",
    balance: 1250000,
    blocked: false,
  },
  {
    id: "gamma",
    name: 'ООО "Гамма Софт"',
    inn: "7704556677",
    account: "40702810200000033445",
    balance: 615000,
    blocked: true,
  },
];

const trustedSignerKeys = {
  "chief-accountant": {
    label: "Главный бухгалтер",
    key: "ALFA_LOGISTIC_PRIVATE_KEY_2026",
  },
  "finance-director": {
    label: "Финансовый директор",
    key: "FINANCE_DIRECTOR_SIGN_KEY_2026",
  },
  "security-officer": {
    label: "Сотрудник ИБ",
    key: "SECURITY_OFFICER_SIGN_KEY_2026",
  },
};

const seedEntries = [
  {
    sender: 'ООО "Форум Трейд"',
    receiver: 'ООО "Вектор Снабжение"',
    amount: 180000,
    risk: 18,
    signatureStatus: "ЭП верна",
    result: "Исполнен",
  },
  {
    sender: 'ООО "Альфа Логистика"',
    receiver: 'ООО "Форум Трейд"',
    amount: 820000,
    risk: 61,
    signatureStatus: "ЭП верна",
    result: "Ручная проверка",
  },
];

function formatCurrency(amount) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(amount);
}

function getCurrentTime() {
  return new Intl.DateTimeFormat("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date());
}

function getCompanyById(id) {
  return companies.find((company) => company.id === id) || null;
}

function populateCompanySelects() {
  const options = companies
    .map((company) => `<option value="${company.id}">${company.name}</option>`)
    .join("");

  senderSelect.innerHTML = options;
  receiverSelect.innerHTML = options;
  senderSelect.value = "alfa";
  receiverSelect.value = "vector";
}

function updatePartyCards() {
  const senderCompany = getCompanyById(senderSelect.value);
  const receiverCompany = getCompanyById(receiverSelect.value);

  if (senderCompany) {
    senderBalance.textContent = formatCurrency(senderCompany.balance);
    senderStatus.textContent = senderCompany.blocked ? "Заблокирована" : "Активна";
    senderStatus.className = senderCompany.blocked ? "company-pill danger" : "company-pill success";
  }

  if (receiverCompany) {
    receiverBalance.textContent = formatCurrency(receiverCompany.balance);
    receiverStatus.textContent = receiverCompany.blocked ? "Заблокирована" : "Активна";
    receiverStatus.className = receiverCompany.blocked ? "company-pill danger" : "company-pill success";
    document.getElementById("inn").value = receiverCompany.inn;
    document.getElementById("account").value = receiverCompany.account;
  }
}

function getPaymentSnapshot(data) {
  return JSON.stringify({
    sender: data.sender,
    receiver: data.receiver,
    inn: data.inn,
    account: data.account,
    amount: data.amount,
    purpose: data.purpose,
    priority: data.priority,
    approver: data.approverLabel,
  });
}

async function sha256(input) {
  const bytes = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function generateSignaturePacket(data) {
  const originalDataHash = await sha256(getPaymentSnapshot(data));
  const signature = await sha256(`${originalDataHash}|${data.privateKey}`);

  return {
    originalDataHash,
    signature,
  };
}

async function verifySignature(data, originalDataHash, signature) {
  if (!originalDataHash || !signature) {
    return {
      valid: false,
      label: "не применялась",
      title: "Подпись еще не применялась",
      tone: "warning",
    };
  }

  const currentHash = await sha256(getPaymentSnapshot(data));
  const expectedSignature = await sha256(`${currentHash}|${data.privateKey}`);
  const valid = currentHash === originalDataHash && expectedSignature === signature;

  return valid
    ? {
        valid: true,
        label: "ЭП верна",
        title: "Подпись подтверждена",
        tone: "success",
        currentHash,
      }
    : {
        valid: false,
        label: "ЭП недействительна",
        title: "Обнаружено несоответствие подписи",
        tone: "danger",
        currentHash,
      };
}

function renderJournal() {
  journalBody.innerHTML = "";

  journal.forEach((entry) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${entry.time}</td>
      <td>${entry.sender}</td>
      <td>${entry.receiver}</td>
      <td><strong>${formatCurrency(entry.amount)}</strong></td>
      <td>${entry.risk}/100</td>
      <td>${entry.signatureStatus}</td>
      <td>${entry.result}</td>
    `;
    journalBody.appendChild(tr);
  });
}

function addTimelineStep(title, description, tone) {
  const step = document.createElement("article");
  step.className = `timeline__step ${tone}`;
  step.innerHTML = `
    <small>${tone === "success" ? "OK" : tone === "warning" ? "CHECK" : "ALERT"}</small>
    <strong>${title}</strong>
    <span>${description}</span>
  `;
  timeline.appendChild(step);
}

function setStatus(title, type) {
  statusTitle.textContent = title;
  statusBadge.className = `badge badge_${type}`;
  statusBadge.textContent = type;
}

function setSignatureStatus(title, label, tone, hash) {
  signatureTitle.textContent = title;
  signatureBadge.className = `badge badge_${tone}`;
  signatureBadge.textContent = label;
  hashPreview.textContent = hash ? `${hash.slice(0, 16)}...` : "будет сформирован при подписании";
}

function renderErrors(errors) {
  errorList.innerHTML = "";

  if (!errors.length) {
    errorBox.hidden = true;
    return;
  }

  errorBox.hidden = false;
  errors.forEach((error) => {
    const li = document.createElement("li");
    li.textContent = error;
    errorList.appendChild(li);
  });
}

function setRisk(value, details = []) {
  riskScore.textContent = `${value} / 100`;
  riskMeter.style.setProperty("--risk-width", `${Math.max(6, value)}%`);

  if (value < 35) {
    riskLevelText.textContent = "Низкий риск";
  } else if (value < 70) {
    riskLevelText.textContent = "Средний риск";
  } else {
    riskLevelText.textContent = "Высокий риск";
  }

  riskBreakdown.innerHTML = "";
  details.forEach((item) => {
    const li = document.createElement("li");
    li.innerHTML = `<span>${item.reason}</span><strong>+${item.points}</strong>`;
    riskBreakdown.appendChild(li);
  });
}

function validateInn(inn) {
  return /^\d{10}$|^\d{12}$/.test(inn);
}

function validateAccount(account) {
  return /^\d{20}$/.test(account);
}

function calculateRisk(data) {
  let score = 10;
  const details = [
    { reason: "Базовый уровень риска для любой новой операции", points: 10 },
  ];

  if (data.amount > 300000) {
    score += 18;
    details.push({ reason: "Сумма платежа выше 300 000 ₽", points: 18 });
  }
  if (data.amount > 500000) {
    score += 22;
    details.push({ reason: "Сумма платежа выше 500 000 ₽", points: 22 });
  }
  if (data.priority === "urgent") {
    score += 9;
    details.push({ reason: "Платеж отмечен как срочный", points: 9 });
  }
  if (data.priority === "critical") {
    score += 18;
    details.push({ reason: "Платеж отмечен как критический", points: 18 });
  }
  if (/нал|займ|срочно|агент/i.test(data.purpose)) {
    score += 15;
    details.push({ reason: "В назначении платежа есть риск-маркеры", points: 15 });
  }
  if (!data.twoFactor) {
    score += 20;
    details.push({ reason: "Отключено двухфакторное подтверждение", points: 20 });
  }
  if (!data.riskEngine) {
    score += 18;
    details.push({ reason: "Отключен антифрод-анализ", points: 18 });
  }
  if (!data.limitControl) {
    score += 14;
    details.push({ reason: "Отключен контроль лимитов", points: 14 });
  }
  if (!data.signatureControl) {
    score += 16;
    details.push({ reason: "Отключен контроль электронной подписи", points: 16 });
  }
  if (data.senderCompany?.blocked) {
    score += 25;
    details.push({ reason: "Отправитель находится в заблокированном статусе", points: 25 });
  }

  return {
    total: Math.min(score, 96),
    details,
  };
}

function verifySignerLegitimacy(data) {
  const trustedSigner = trustedSignerKeys[data.approverValue];

  if (!trustedSigner) {
    return {
      trusted: false,
      message: "Для выбранной роли нет доверенного ключа",
    };
  }

  if (data.privateKey !== trustedSigner.key) {
    return {
      trusted: false,
      message: `Ключ не соответствует доверенному ключу роли «${trustedSigner.label}»`,
    };
  }

  return {
    trusted: true,
    message: `Ключ соответствует доверенному ключу роли «${trustedSigner.label}»`,
  };
}

function collectValidationErrors(data) {
  const errors = [];

  if (!data.senderCompany) {
    errors.push("Отправитель должен быть выбран из списка зарегистрированных компаний.");
  }
  if (!data.receiverCompany) {
    errors.push("Получатель должен быть выбран из списка зарегистрированных компаний.");
  }
  if (data.senderCompany && data.receiverCompany && data.senderCompany.id === data.receiverCompany.id) {
    errors.push("Нельзя выполнить перевод компании самой себе.");
  }
  if (!data.amount || Number.isNaN(data.amount)) {
    errors.push("Сумма платежа должна быть указана.");
  } else if (data.amount <= 0) {
    errors.push("Сумма платежа должна быть больше нуля.");
  }
  if (!data.purpose) {
    errors.push("Назначение платежа не должно быть пустым.");
  }
  if (!validateInn(data.inn)) {
    errors.push("ИНН получателя должен содержать 10 или 12 цифр.");
  }
  if (!validateAccount(data.account)) {
    errors.push("Счет получателя должен содержать 20 цифр.");
  }
  if (data.senderCompany?.blocked) {
    errors.push("Платеж от заблокированной компании выполнить нельзя.");
  }
  if (data.limitControl && data.senderCompany && data.amount > data.senderCompany.balance) {
    errors.push("Недостаточно средств на счете отправителя для выполнения операции.");
  }

  return errors;
}

function getValidationResultLabel(errors) {
  if (!errors.length) {
    return "";
  }
  if (errors.some((error) => error.includes("самой себе"))) {
    return "Перевод самому себе";
  }
  if (errors.some((error) => error.includes("Недостаточно средств"))) {
    return "Недостаточно средств";
  }
  if (errors.some((error) => error.includes("заблокированной компании"))) {
    return "Отправитель заблокирован";
  }
  if (errors.some((error) => error.includes("ИНН"))) {
    return "Некорректный ИНН";
  }
  if (errors.some((error) => error.includes("Счет получателя"))) {
    return "Некорректный счет";
  }
  if (errors.some((error) => error.includes("Сумма платежа должна быть больше нуля"))) {
    return "Некорректная сумма";
  }
  return "Ошибка валидации";
}

function buildDecision(data, risk, signatureCheck, validationErrors) {
  if (validationErrors.length) {
    return {
      status: "danger",
      title: "Платеж отклонен",
      result: getValidationResultLabel(validationErrors),
    };
  }

  if (data.signatureControl && !signatureCheck.valid) {
    return {
      status: "danger",
      title: "Операция отклонена по ЭП",
      result: signatureCheck.label,
    };
  }

  if (data.limitControl && data.amount > 1000000) {
    return {
      status: "danger",
      title: "Платеж заблокирован",
      result: "Превышен лимит",
    };
  }

  if (risk >= 70) {
    return {
      status: "danger",
      title: "Нужна дополнительная проверка",
      result: "Высокий риск",
    };
  }

  if (risk >= 35 || data.amount > 500000) {
    return {
      status: "warning",
      title: "Ожидается ручное подтверждение",
      result: "Ручная проверка",
    };
  }

  return {
    status: "success",
    title: "Платеж безопасно проведен",
    result: "Исполнен",
  };
}

function collectFormData() {
  const senderCompany = getCompanyById(senderSelect.value);
  const receiverCompany = getCompanyById(receiverSelect.value);

  return {
    senderCompany,
    receiverCompany,
    sender: senderCompany?.name || "",
    receiver: receiverCompany?.name || "",
    inn: document.getElementById("inn").value.trim(),
    account: document.getElementById("account").value.trim(),
    amount: Number(document.getElementById("amount").value),
    purpose: document.getElementById("purpose").value.trim(),
    priority: document.getElementById("priority").value,
    approverValue: document.getElementById("approver").value,
    approverLabel: document.getElementById("approver").selectedOptions[0].textContent,
    privateKey: document.getElementById("private-key").value.trim(),
    detailsCheck: document.getElementById("check-details").checked,
    limitControl: document.getElementById("limit-control").checked,
    riskEngine: document.getElementById("risk-engine").checked,
    twoFactor: document.getElementById("two-factor").checked,
    signatureControl: document.getElementById("signature-control").checked,
    simulationMode: document.getElementById("simulation-mode").value,
  };
}

function applyBalances(data) {
  if (!data.senderCompany || !data.receiverCompany) {
    return;
  }

  data.senderCompany.balance -= data.amount;
  data.receiverCompany.balance += data.amount;
  updatePartyCards();
}

async function processPayment(data) {
  const start = performance.now();
  const riskData = calculateRisk(data);
  const risk = riskData.total;
  const tamperApplied = data.simulationMode === "tamper";
  const validationErrors = collectValidationErrors(data);

  timeline.innerHTML = "";
  renderErrors(validationErrors);

  const signatureControlEnabled = data.signatureControl;
  let originalDataHash = originalDataHashField.value;
  let signature = signatureField.value;
  let verificationData = data;

  if (signatureControlEnabled) {
    const packet = await generateSignaturePacket(data);
    originalDataHash = packet.originalDataHash;
    signature = packet.signature;
    originalDataHashField.value = packet.originalDataHash;
    signatureField.value = packet.signature;

    addTimelineStep(
      "Формирование хеша документа",
      "По реквизитам платежа рассчитан хеш документа, который затем используется для подписания.",
      "success"
    );
    addTimelineStep(
      "Подписание хеша",
      `Хеш подписан ключом ЭП выбранного подписанта: ${data.approverLabel}.`,
      "success"
    );
  } else {
    originalDataHashField.value = "";
    signatureField.value = "";
    addTimelineStep(
      "Подписание документа",
      "Механизм электронной подписи отключен в демонстрационном режиме.",
      "warning"
    );
  }

  if (signatureControlEnabled && tamperApplied) {
    verificationData = {
      ...data,
      amount: data.amount + 50000,
    };
    addTimelineStep(
      "Сценарий 6: подмена данных",
      `После подписания сумма была изменена с ${formatCurrency(data.amount)} до ${formatCurrency(verificationData.amount)}.`,
      "warning"
    );
  }

  const signatureCheck = signatureControlEnabled
    ? await verifySignature(verificationData, originalDataHash, signature)
    : {
        valid: false,
        label: "не применялась",
        title: "Контроль ЭП отключен",
        tone: "warning",
      };

  const signerLegitimacy = signatureControlEnabled
    ? verifySignerLegitimacy(data)
    : {
        trusted: false,
        message: "проверка доверенного ключа отключена",
      };

  if (signatureControlEnabled && signatureCheck.valid && !signerLegitimacy.trusted) {
    signatureCheck.valid = false;
    signatureCheck.label = "ЭП не легитимна";
    signatureCheck.title = "Подпись не прошла проверку доверенного ключа";
    signatureCheck.tone = "danger";
  }

  if (validationErrors.length) {
    addTimelineStep(
      "Проверка входных данных",
      "Система обнаружила ошибки заполнения или недопустимое состояние участников операции.",
      "danger"
    );
  } else {
    addTimelineStep(
      "Проверка входных данных",
      "Все обязательные поля заполнены, отправитель и получатель выбраны корректно.",
      "success"
    );
  }

  if (data.limitControl) {
    addTimelineStep(
      "Проверка достаточности средств",
      data.senderCompany && data.amount <= data.senderCompany.balance
        ? `На счете отправителя достаточно средств: ${formatCurrency(data.senderCompany.balance)}.`
        : "На счете отправителя недостаточно средств для выполнения платежа.",
      data.senderCompany && data.amount <= data.senderCompany.balance ? "success" : "danger"
    );
  }

  if (data.riskEngine) {
    addTimelineStep(
      "Антифрод-анализ",
      `Оценка риска составила ${risk} баллов на основе суммы, срочности, статуса отправителя и защитных механизмов.`,
      risk >= 70 ? "danger" : risk >= 35 ? "warning" : "success"
    );
  }

  if (data.twoFactor) {
    addTimelineStep(
      "Подтверждение операции",
      `Подтверждающее лицо: ${data.approverLabel}. Второй фактор успешно пройден.`,
      "success"
    );
  }

  addTimelineStep(
    "Проверка ЭП",
    signatureControlEnabled
      ? signatureCheck.valid
        ? "Система повторно вычислила хеш документа и подтвердила совпадение с подписанными данными."
        : signerLegitimacy.trusted
          ? "Повторно вычисленный хеш не совпал с подписанными данными. Возможна подмена реквизитов."
          : signerLegitimacy.message
      : "Контроль электронной подписи не применялся.",
    signatureCheck.tone
  );

  const decision = buildDecision(data, risk, signatureCheck, validationErrors);

  if (tamperApplied) {
    addTimelineStep(
      "Результат сценария подмены",
      "Система отклонила операцию, так как после подписания были изменены параметры платежа.",
      "danger"
    );
  }

  addTimelineStep(
    "Итог обработки",
    validationErrors.length
      ? `Операция отклонена. Пользователю показаны ошибки: ${validationErrors.join(" ")}`
      : `${decision.title}. Результат для журнала: ${decision.result}.`,
    decision.status
  );

  if (decision.status === "success") {
    applyBalances(data);
  }

  setStatus(decision.title, decision.status);
  setSignatureStatus(signatureCheck.title, signatureCheck.label, signatureCheck.tone, signatureCheck.currentHash || originalDataHash);
  signatureLegitimacy.textContent = signerLegitimacy.message;
  setRisk(risk, riskData.details);
  processingTime.textContent = `${((performance.now() - start) / 1000).toFixed(1)} сек`;

  journal.unshift({
    time: getCurrentTime(),
    sender: data.sender,
    receiver: data.receiver,
    amount: data.amount,
    risk,
    signatureStatus: signatureCheck.label,
    result: validationErrors.length ? getValidationResultLabel(validationErrors) : decision.result,
  });

  renderJournal();
}

async function runTamperScenario() {
  const signedData = collectFormData();

  if (!signedData.signatureControl) {
    setStatus("Сценарий тестирования недоступен", "warning");
    setSignatureStatus("Для теста нужен включенный контроль ЭП", "не применялась", "warning", "");
    signatureLegitimacy.textContent = "проверка доверенного ключа отключена";
    timeline.innerHTML = "";
    renderErrors(["Включите контроль электронной подписи, чтобы смоделировать подмену суммы после подписания."]);
    addTimelineStep(
      "Сценарий 6: проверка ЭП",
      "Для сценария подмены данных необходимо включить контроль электронной подписи.",
      "warning"
    );
    return;
  }

  await processPayment(signedData);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = collectFormData();

  if (data.simulationMode === "tamper") {
    await runTamperScenario();
    return;
  }

  await processPayment(data);
});

senderSelect.addEventListener("change", updatePartyCards);
receiverSelect.addEventListener("change", updatePartyCards);

seedEntries.forEach((entry) => {
  journal.push({ ...entry, time: getCurrentTime() });
});

populateCompanySelects();
updatePartyCards();
renderJournal();
setRisk(10, [{ reason: "Базовый уровень риска для любой новой операции", points: 10 }]);
setSignatureStatus("Подпись будет проверена при обработке", "не применялась", "idle", "");
signatureLegitimacy.textContent = "ожидается проверка доверенного ключа";
renderErrors([]);
