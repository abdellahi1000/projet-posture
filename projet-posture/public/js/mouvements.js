let modal = document.getElementById("movementModal");

function openModal() {
    modal.style.display = "block";
}
function closeModal() {
    modal.style.display = "none";
}

function saveMovement() {
    const text = document.getElementById("movementText").value;
    if (!text) return;

    const li = document.createElement("li");
    li.textContent = text;

    document.getElementById("movementList").appendChild(li);
    document.getElementById("movementText").value = "";
    closeModal();
}

// 🤖 Mini IA
function talkAI() {
    const responses = [
        "Continue, tu progresses très bien ! 💪",
        "Ajoute un nouveau mouvement pour suivre tes performances 🔥",
        "Besoin d’aide ? Je suis là 🤖",
        "Super travail aujourd’hui !"
    ];

    let random = responses[Math.floor(Math.random() * responses.length)];
    document.getElementById("aiResponse").innerText = random;
}
