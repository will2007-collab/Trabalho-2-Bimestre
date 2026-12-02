const STORAGE_KEY = "reembolsos_agrupados_db_v2";
const LIMIT_KEY = "teto_reembolso_valor_v2";

let relatorios = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

let tetoLimite = Number(localStorage.getItem(LIMIT_KEY));

if (!Number.isFinite(tetoLimite)) {
  tetoLimite = 500;
}

const form = document.getElementById("form-reembolso");
const listaItensForm = document.getElementById("lista-itens-form");
const tabela = document.getElementById("lista-despesas");
const inputTeto = document.getElementById("tetoLimite");
const filtroStatus = document.getElementById("filtro-status");
const filtroCategoria = document.getElementById("filtro-categoria");

inputTeto.value = tetoLimite.toFixed(2);

const moeda = valor => Number(valor || 0).toLocaleString("pt-BR", {
  style: "currency",
  currency: "BRL"
});

const dataBR = iso => {
  if (!iso) return "-";

  const [ano, mes, dia] = iso.split("-");

  return `${dia}/${mes}/${ano}`;
};

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[char]));
}

function mostrarToast(mensagem, erro = false) {
  const toast = document.getElementById("toast");

  toast.textContent = mensagem;
  toast.className = "toast show" + (erro ? " error" : "");

  clearTimeout(window.toastTimer);

  window.toastTimer = setTimeout(() => {
    toast.className = "toast";
  }, 3200);
}

function salvarDados() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(relatorios));
    localStorage.setItem(LIMIT_KEY, String(tetoLimite));

    return true;
  } catch (error) {
    mostrarToast(
      "Não foi possível salvar. Arquivos grandes podem exceder o armazenamento do navegador.",
      true
    );

    return false;
  }
}

function novoItem(
  data = "",
  categoria = "Uber/Transporte",
  valor = "",
  descricao = ""
) {
  const div = document.createElement("div");

  div.className = "item";

  div.innerHTML = `
    <div class="form-group">
      <label>Data *</label>
      <input
        type="date"
        class="item-data"
        value="${data}"
        required
      >
    </div>

    <div class="form-group">
      <label>Categoria *</label>
      <select class="item-categoria" required>
        <option>Uber/Transporte</option>
        <option>Alimentação</option>
        <option>Hospedagem</option>
        <option>Combustível</option>
        <option>Material de escritório</option>
        <option>Viagem</option>
        <option>Outros</option>
      </select>
    </div>

    <div class="form-group">
      <label>Valor *</label>
      <input
        type="text"
        inputmode="decimal"
        class="item-valor"
        value="${valor}"
        placeholder="0,00"
        required
      >
    </div>

    <div class="form-group">
      <label>Descrição *</label>
      <input
        type="text"
        class="item-descricao"
        maxlength="120"
        value="${escapeHTML(descricao)}"
        placeholder="Ex.: Uber até cliente"
        required
      >
    </div>

    <div class="form-group">
      <label>
        Comprovante
        <span class="hint">(opcional)</span>
      </label>

      <input
        type="file"
        class="item-comprovante"
        accept="image/*,application/pdf"
      >
    </div>

    <button
      type="button"
      class="btn remove-item btn-small"
      title="Remover despesa"
    >
      ✕
    </button>
  `;

  div.querySelector(".item-categoria").value = categoria;

  div.querySelector(".remove-item").addEventListener("click", () => {
    const itens = document.querySelectorAll(".item");

    if (itens.length === 1) {
      mostrarToast(
        "A solicitação precisa ter pelo menos uma despesa.",
        true
      );

      return;
    }

    div.remove();
  });

  listaItensForm.appendChild(div);
}

function lerArquivo(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      return resolve("");
    }

    // Limita o tamanho do comprovante a 1,5 MB.
    if (file.size > 1.5 * 1024 * 1024) {
      reject(new Error("O comprovante deve ter no máximo 1,5 MB."));
      return;
    }

    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;

    reader.readAsDataURL(file);
  });
}

function normalizarValor(valor) {
  if (typeof valor === "number") {
    return Number.isFinite(valor) ? valor : 0;
  }

  let texto = String(valor ?? "").trim().replace(/R\$\s?/g, "");

  if (!texto) {
    return 0;
  }

  // Aceita valores como 123,45 ou 1.234,56.
  if (texto.includes(",")) {
    texto = texto.replace(/\./g, "").replace(",", ".");
  }

  const numero = Number(texto);

  return Number.isFinite(numero) ? numero : 0;
}

function totalRelatorio(relatorio) {
  return relatorio.itens.reduce(
    (soma, item) => soma + normalizarValor(item.valor),
    0
  );
}

function statusClasse(status) {
  return {
    "Pendente": "status-pendente",
    "Aprovação Pendente (Gerência)": "status-gerencia",
    "Aprovado": "status-aprovado",
    "Recusado": "status-recusado",
    "Reembolsado": "status-reembolsado"
  }[status] || "status-pendente";
}

function atualizarCategorias() {
  const atual = filtroCategoria.value;

  const categorias = [
    ...new Set(
      relatorios.flatMap(r => r.itens.map(i => i.categoria))
    )
  ].sort();

  filtroCategoria.innerHTML =
    '<option value="Todas">Todas as categorias</option>';

  categorias.forEach(categoria => {
    const option = document.createElement("option");

    option.value = categoria;
    option.textContent = categoria;

    filtroCategoria.appendChild(option);
  });

  if (categorias.includes(atual)) {
    filtroCategoria.value = atual;
  }
}

function renderizar() {
  atualizarCategorias();

  const statusSelecionado = filtroStatus.value;
  const categoriaSelecionada = filtroCategoria.value;

  const filtrados = relatorios.filter(relatorio => {
    const okStatus =
      statusSelecionado === "Todos" ||
      relatorio.status === statusSelecionado;

    const okCategoria =
      categoriaSelecionada === "Todas" ||
      relatorio.itens.some(
        item => item.categoria === categoriaSelecionada
      );

    return okStatus && okCategoria;
  });

  tabela.innerHTML = "";

  if (!filtrados.length) {
    tabela.innerHTML = `
      <tr>
        <td colspan="7">
          <div class="empty">
            📭
            <br><br>
            Nenhuma solicitação encontrada com os filtros atuais.
          </div>
        </td>
      </tr>
    `;
  } else {
    filtrados.forEach(rel => {
      const total = totalRelatorio(rel);
      const excede = total > tetoLimite;

      const itensHTML = `
        <ul class="expense-list">
          ${rel.itens.map(item => `
            <li>
              <strong>
                ${escapeHTML(item.categoria)} • ${moeda(item.valor)}
              </strong>

              <small>
                ${dataBR(item.data)} — ${escapeHTML(item.descricao)}
              </small>

              ${
                item.comprovanteUrl
                  ? `
                    <a
                      class="receipt-link"
                      href="${item.comprovanteUrl}"
                      target="_blank"
                      rel="noopener"
                    >
                      📎 Ver comprovante
                    </a>
                  `
                  : `
                    <small>Sem comprovante anexado</small>
                  `
              }
            </li>
          `).join("")}
        </ul>
      `;

      const tr = document.createElement("tr");

      tr.innerHTML = `
        <td>
          <strong>${escapeHTML(rel.tituloRelatorio)}</strong>

          <small style="display:block;color:#64748b;margin-top:4px">
            Criado em ${dataBR(rel.dataCriacao)}
          </small>
        </td>

        <td>
          <strong>${escapeHTML(rel.funcionario)}</strong>
        </td>

        <td>
          ${itensHTML}
        </td>

        <td>
          <strong style="font-size:.9rem">
            ${moeda(total)}
          </strong>

          ${
            excede
              ? `
                <small style="display:block;color:#b45309;margin-top:4px;font-weight:700">
                  ⚠ Acima do limite
                </small>
              `
              : ""
          }
        </td>

        <td>
          <div style="background:#f8fafc;padding:8px;border-radius:8px;max-width:180px">
            ${escapeHTML(rel.dadosPagamento)}
          </div>
        </td>

        <td>
          <span class="status ${statusClasse(rel.status)}">
            ${escapeHTML(rel.status)}
          </span>

          ${
            rel.motivoRejeicao
              ? `
                <small style="display:block;color:#b91c1c;margin-top:5px">
                  <strong>Motivo:</strong>
                  ${escapeHTML(rel.motivoRejeicao)}
                </small>
              `
              : ""
          }
        </td>

        <td class="actions"></td>
      `;

      const actions = tr.querySelector(".actions");

      if (
        rel.status === "Pendente" ||
        rel.status === "Aprovação Pendente (Gerência)"
      ) {
        const aprovar = document.createElement("button");

        aprovar.className = "btn btn-success btn-small";
        aprovar.textContent = "Aprovar";

        aprovar.onclick = () => {
          alterarStatus(rel.id, "Aprovado");
        };

        actions.appendChild(aprovar);

        const recusar = document.createElement("button");

        recusar.className = "btn btn-danger btn-small";
        recusar.textContent = "Recusar";

        recusar.onclick = () => {
          recusarRelatorio(rel.id);
        };

        actions.appendChild(recusar);
      }

      if (rel.status === "Aprovado") {
        const reembolsar = document.createElement("button");

        reembolsar.className = "btn btn-primary btn-small";
        reembolsar.textContent = "Marcar pago";

        reembolsar.onclick = () => {
          alterarStatus(rel.id, "Reembolsado");
        };

        actions.appendChild(reembolsar);
      }

      if (
        rel.status === "Reembolsado" ||
        rel.status === "Recusado"
      ) {
        actions.innerHTML = `
          <span style="color:#64748b;font-size:.72rem">
            Finalizado
          </span>
        `;
      }

      tabela.appendChild(tr);
    });
  }

  const total = relatorios.reduce(
    (s, r) => s + totalRelatorio(r),
    0
  );

  const porStatus = status => relatorios
    .filter(r => r.status === status)
    .reduce((s, r) => s + totalRelatorio(r), 0);

  document.getElementById("stat-total").textContent = moeda(total);

  document.getElementById("stat-pendente").textContent =
    moeda(
      porStatus("Pendente") +
      porStatus("Aprovação Pendente (Gerência)")
    );

  document.getElementById("stat-aprovado").textContent =
    moeda(porStatus("Aprovado"));

  document.getElementById("stat-reembolsado").textContent =
    moeda(porStatus("Reembolsado"));

  document.getElementById("count-pendente").textContent =
    `${
      relatorios.filter(
        r =>
          r.status === "Pendente" ||
          r.status === "Aprovação Pendente (Gerência)"
      ).length
    } solicitação(ões)`;

  document.getElementById("count-aprovado").textContent =
    `${
      relatorios.filter(r => r.status === "Aprovado").length
    } solicitação(ões)`;

  document.getElementById("count-reembolsado").textContent =
    `${
      relatorios.filter(r => r.status === "Reembolsado").length
    } solicitação(ões)`;

  document.getElementById("total-solicitado").textContent =
    moeda(total);

  document.getElementById("resultado-filtro").textContent =
    `Exibindo ${filtrados.length} de ${relatorios.length} solicitação(ões)`;
}

function alterarStatus(id, novoStatus) {
  const rel = relatorios.find(r => r.id === id);

  if (!rel) {
    return;
  }

  rel.status = novoStatus;
  rel.motivoRejeicao = "";

  salvarDados();
  renderizar();

  mostrarToast(`Solicitação marcada como "${novoStatus}".`);
}

function recusarRelatorio(id) {
  const motivo = prompt("Informe o motivo da recusa:");

  if (motivo === null) {
    return;
  }

  if (!motivo.trim()) {
    mostrarToast(
      "A recusa precisa ter uma justificativa.",
      true
    );

    return;
  }

  const rel = relatorios.find(r => r.id === id);

  if (!rel) {
    return;
  }

  rel.status = "Recusado";
  rel.motivoRejeicao = motivo.trim();

  salvarDados();
  renderizar();

  mostrarToast(
    "Solicitação recusada e justificativa registrada."
  );
}

document
  .getElementById("btn-add-item")
  .addEventListener("click", () => novoItem());

inputTeto.addEventListener("change", () => {
  const valor = normalizarValor(inputTeto.value);

  if (!Number.isFinite(valor) || valor < 0) {
    inputTeto.value = tetoLimite.toFixed(2);

    mostrarToast("Informe um limite válido.", true);

    return;
  }

  tetoLimite = valor;

  salvarDados();
  renderizar();

  mostrarToast("Limite de aprovação atualizado.");
});

filtroStatus.addEventListener("change", renderizar);
filtroCategoria.addEventListener("change", renderizar);

form.addEventListener("reset", () => {
  setTimeout(() => {
    listaItensForm.innerHTML = "";

    novoItem(new Date().toISOString().split("T")[0]);
  }, 0);
});

form.addEventListener("submit", async event => {
  event.preventDefault();

  const linhas = [...document.querySelectorAll(".item")];

  if (!linhas.length) {
    mostrarToast("Adicione pelo menos uma despesa.", true);
    return;
  }

  try {
    const itens = [];

    for (const linha of linhas) {
      const valor = normalizarValor(
        linha.querySelector(".item-valor").value
      );

      if (!Number.isFinite(valor) || valor <= 0) {
        mostrarToast(
          "Todos os valores devem ser maiores que zero.",
          true
        );

        return;
      }

      const arquivo =
        linha.querySelector(".item-comprovante").files[0];

      const comprovanteUrl = await lerArquivo(arquivo);

      itens.push({
        data: linha.querySelector(".item-data").value,

        categoria:
          linha.querySelector(".item-categoria").value,

        valor: Number(valor.toFixed(2)),

        descricao:
          linha.querySelector(".item-descricao").value.trim(),

        comprovanteUrl
      });
    }

    const total = itens.reduce(
      (s, item) => s + item.valor,
      0
    );

    const novoRelatorio = {
      id: crypto.randomUUID
        ? crypto.randomUUID()
        : String(Date.now()),

      funcionario:
        document.getElementById("funcionario").value.trim(),

      tituloRelatorio:
        document.getElementById("tituloRelatorio").value.trim(),

      dadosPagamento:
        document.getElementById("dadosPagamento").value.trim(),

      dataCriacao:
        new Date().toISOString().split("T")[0],

      status:
        total > tetoLimite
          ? "Aprovação Pendente (Gerência)"
          : "Pendente",

      motivoRejeicao: "",

      itens
    };

    relatorios.unshift(novoRelatorio);

    if (!salvarDados()) {
      relatorios.shift();
      return;
    }

    form.reset();
    renderizar();

    if (total > tetoLimite) {
      mostrarToast(
        `Solicitação enviada. Total de ${moeda(total)} exige análise da gerência.`
      );
    } else {
      mostrarToast(
        "Solicitação de reembolso enviada com sucesso!"
      );
    }

  } catch (error) {
    mostrarToast(
      error.message || "Não foi possível processar o comprovante.",
      true
    );
  }
});

// Cria a primeira despesa automaticamente.
novoItem(new Date().toISOString().split("T")[0]);

// Atualiza a tabela e os indicadores ao abrir o sistema.
renderizar();