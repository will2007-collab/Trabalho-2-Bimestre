const formulario = document.getElementById("formVisitante");
const listaVisitantes = document.getElementById("listaVisitantes");

let visitantes = [];

formulario.addEventListener("submit", function(event) {
    event.preventDefault();

    const nome = document.getElementById("nome").value;
    const cpf = document.getElementById("cpf").value;
    const empresa = document.getElementById("empresa").value;
    const entrada = document.getElementById("entrada").value;
    const saida = document.getElementById("saida").value;

    const visitante = {
        nome: nome,
        cpf: cpf,
        empresa: empresa,
        entrada: entrada,
        saida: saida
    };

    visitantes.push(visitante);

    mostrarVisitantes();

    formulario.reset();
});


function mostrarVisitantes() {

    listaVisitantes.innerHTML = "";

    visitantes.forEach(function(visitante) {

        const linha = document.createElement("tr");

        linha.innerHTML = `
            <td>${visitante.nome}</td>
            <td>${visitante.cpf}</td>
            <td>${visitante.empresa}</td>
            <td>${visitante.entrada}</td>
            <td>${visitante.saida}</td>
        `;

        listaVisitantes.appendChild(linha);
    });
}