var monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function el(id) {
    return document.getElementById(id);
}

var products = [];
var orders = [];
var categories = [];
var expenses = [];
var ingredients = [];
var movements = [];
var currentItems = [];
var editingProductId = null;
var editingExpenseId = null;

function escapeText(value) {
    var text = String(value);
    text = text.split("&").join("&amp;");
    text = text.split("<").join("&lt;");
    text = text.split(">").join("&gt;");
    text = text.split('"').join("&quot;");
    return text;
}

function money(amount) {
    var number = Number(amount);
    if (isNaN(number)) {
        number = 0;
    }
    return "₱" + number.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function roundTwo(number) {
    return Math.round(number * 100) / 100;
}

function dateKey(value) {
    var d = new Date(value);
    var month = d.getMonth() + 1;
    var day = d.getDate();
    if (month < 10) {
        month = "0" + month;
    }
    if (day < 10) {
        day = "0" + day;
    }
    return d.getFullYear() + "-" + month + "-" + day;
}

function todayKey() {
    return dateKey(new Date());
}

function monthName(key) {
    var parts = key.split("-");
    return monthNames[Number(parts[1]) - 1] + " " + parts[0];
}

function dayName(key) {
    var parts = key.split("-");
    return monthNames[Number(parts[1]) - 1] + " " + Number(parts[2]) + ", " + parts[0];
}

function niceDate(value) {
    return new Date(value).toLocaleString("en-PH");
}

function findById(list, id) {
    for (var i = 0; i < list.length; i++) {
        if (list[i].id == id) {
            return list[i];
        }
    }
    return null;
}

function getRow(rows, key, label) {
    for (var i = 0; i < rows.length; i++) {
        if (rows[i].key == key) {
            return rows[i];
        }
    }
    var row = { key: key, label: label, value: 0, orders: 0, sales: 0, expenses: 0, qty: 0, count: 0 };
    rows.push(row);
    return row;
}

function sortRows(rows, field, descending) {
    for (var i = 0; i < rows.length - 1; i++) {
        for (var j = 0; j < rows.length - 1 - i; j++) {
            var swap = false;
            if (descending) {
                if (rows[j][field] < rows[j + 1][field]) {
                    swap = true;
                }
            } else {
                if (rows[j][field] > rows[j + 1][field]) {
                    swap = true;
                }
            }
            if (swap) {
                var temp = rows[j];
                rows[j] = rows[j + 1];
                rows[j + 1] = temp;
            }
        }
    }
}

function firstRows(rows, count) {
    var result = [];
    for (var i = 0; i < rows.length && i < count; i++) {
        result.push(rows[i]);
    }
    return result;
}

function itemsText(order) {
    var text = "";
    for (var i = 0; i < order.items.length; i++) {
        if (i > 0) {
            text += ", ";
        }
        text += order.items[i].name + " x" + order.items[i].quantity;
    }
    return text;
}

function statusBadge(item) {
    if (item.qty <= 0) {
        return '<span class="badge out">Out of stock</span>';
    }
    if (item.qty <= item.min) {
        return '<span class="badge low">Low stock</span>';
    }
    return '<span class="badge ok">In stock</span>';
}

function quantityText(qty, unit) {
    return qty + " " + escapeText(unit);
}

function authHeaders() {
    return {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + sessionStorage.getItem("restovaToken")
    };
}

function apiCall(method, url, data, onDone) {
    var options = { method: method, headers: authHeaders() };
    if (data != null) {
        options.body = JSON.stringify(data);
    }
    fetch(url, options)
    .then(function (response) {
        return response.text().then(function (text) {
            var body = {};
            try {
                body = JSON.parse(text);
            } catch (e) {
                body = { success: false, message: "Server sent a non-JSON response (status " + response.status + "): " + text.substring(0, 200) };
            }
            return { status: response.status, ok: response.ok, body: body };
        });
    })
    .then(function (result) {
        if (result.status == 401) {
            logout();
            return;
        }
        onDone(result);
    })
    .catch(function (error) {
        alert("Request failed: " + method + " " + url + "\n" + error);
    });
}

function logout() {
    sessionStorage.removeItem("restovaToken");
    sessionStorage.removeItem("restovaUser");
    sessionStorage.removeItem("restovaRole");
    window.location.href = "login.html";
}

function applyRole() {
    var role = sessionStorage.getItem("restovaRole");
    var name = sessionStorage.getItem("restovaUser");
    el("whoName").innerHTML = escapeText(name);
    el("whoRole").innerHTML = escapeText(role) + " account";
    var buttons = document.getElementsByClassName("nav-btn");
    for (var i = 0; i < buttons.length; i++) {
        var page = buttons[i].getAttribute("data-page");
        if (role == "Cashier" && page != "orders" && page != "sales") {
            buttons[i].style.display = "none";
        } else {
            buttons[i].style.display = "flex";
        }
    }
    if (role == "Cashier") {
        el("inventoryMenu").style.display = "none";
    }
}

function showPage(name) {
    if (sessionStorage.getItem("restovaRole") == "Cashier" && name != "orders" && name != "sales") {
        name = "orders";
    }
    var pages = document.getElementsByClassName("page");
    for (var i = 0; i < pages.length; i++) {
        pages[i].style.display = "none";
    }
    el(name).style.display = "block";

    if (name == "stock") {
        el("inventoryMenu").style.display = "block";
        el("inventoryArrow").src = "icons/up.svg";
    } else {
        el("inventoryMenu").style.display = "none";
        el("inventoryArrow").src = "icons/down.svg";
    }

    var buttons = document.getElementsByClassName("nav-btn");
    for (var j = 0; j < buttons.length; j++) {
        if (buttons[j].getAttribute("data-page") == name) {
            buttons[j].className = "nav-btn active";
        } else {
            buttons[j].className = "nav-btn";
        }
    }
    refreshAll();
    window.scrollTo(0, 0);
}

function toggleInventory() {
    if (el("inventoryMenu").style.display == "block") {
        el("inventoryMenu").style.display = "none";
        el("inventoryArrow").src = "icons/down.svg";
    } else {
        showPage("stock");
    }
}

function refreshAll() {
    loadCategoryOptions();
    showDashboard();
    showProducts();
    loadOrderProducts();
    showOrder();
    showSales();
    showStock();
    showExpenses();
    showReports();
}

function loadCategories() {
    apiCall("GET", "/api/categories", null, function (result) {
        if (!result.ok) {
            alert(result.body.message);
            return;
        }
        categories = [];
        for (var i = 0; i < result.body.length; i++) {
            categories.push(result.body[i].name);
        }
        refreshAll();
    });
}

function addCategory() {
    var name = el("newCategory").value.trim();
    if (name == "") {
        alert("Enter a category name.");
        return;
    }
    apiCall("POST", "/api/categories", { name: name }, function (result) {
        if (!result.ok) {
            alert(result.body.message);
            return;
        }
        el("newCategory").value = "";
        loadCategories();
    });
}

function loadCategoryOptions() {
    var select = el("productCategory");
    var current = select.value;
    var html = '<option value="">Select Category</option>';
    for (var i = 0; i < categories.length; i++) {
        html += '<option value="' + escapeText(categories[i]) + '">' + escapeText(categories[i]) + '</option>';
    }
    select.innerHTML = html;
    select.value = current;
}

function loadProducts() {
    apiCall("GET", "/api/products", null, function (result) {
        if (!result.ok) {
            alert(result.body.message);
            return;
        }
        products = [];
        for (var i = 0; i < result.body.length; i++) {
            var p = result.body[i];
            products.push({ id: p.id, name: p.name, category: p.category, price: Number(p.price), available: p.available });
        }
        refreshAll();
    });
}

function showProducts() {
    var table = el("productTable");
    if (products.length == 0) {
        table.innerHTML = '<tr><td colspan="5" class="empty">No products yet.</td></tr>';
        return;
    }
    var html = "";
    for (var i = 0; i < products.length; i++) {
        var p = products[i];
        var label = "Unavailable";
        var style = "btn-small off";
        if (p.available) {
            label = "Available";
            style = "btn-small on";
        }
        html += "<tr>";
        html += "<td>" + escapeText(p.name) + "</td>";
        html += "<td>" + escapeText(p.category) + "</td>";
        html += "<td>" + money(p.price) + "</td>";
        html += '<td><button class="' + style + '" onclick="toggleAvailable(' + p.id + ')">' + label + "</button></td>";
        html += '<td><button class="btn-small edit" onclick="editProduct(' + p.id + ')">Edit</button> ';
        html += '<button class="btn-small delete" onclick="deleteProduct(' + p.id + ')">Delete</button></td>';
        html += "</tr>";
    }
    table.innerHTML = html;
}

function saveProduct() {
    var name = el("productName").value.trim();
    var category = el("productCategory").value;
    var price = Number(el("productPrice").value);
    var available = el("productAvailable").value == "yes";

    if (name == "" || category == "" || !(price > 0)) {
        alert("Please enter valid product information.");
        return false;
    }

    for (var i = 0; i < products.length; i++) {
        if (products[i].name.toLowerCase() == name.toLowerCase() && products[i].category == category && products[i].id != editingProductId) {
            alert("This product already exists in that category.");
            return false;
        }
    }

    var data = { name: name, category: category, price: price, available: available };

    if (editingProductId == null) {
        apiCall("POST", "/api/products", data, function (result) {
            if (!result.ok) {
                alert(result.body.message);
                return;
            }
            alert("Product added successfully!");
            cancelProductEdit();
            loadProducts();
        });
    } else {
        apiCall("PUT", "/api/products/" + editingProductId, data, function (result) {
            if (!result.ok) {
                alert(result.body.message);
                return;
            }
            alert("Product updated successfully!");
            cancelProductEdit();
            loadProducts();
        });
    }
    return false;
}

function editProduct(id) {
    var product = findById(products, id);
    editingProductId = id;
    el("productName").value = product.name;
    el("productCategory").value = product.category;
    el("productPrice").value = product.price;
    if (product.available) {
        el("productAvailable").value = "yes";
    } else {
        el("productAvailable").value = "no";
    }
    el("productFormTitle").innerHTML = "Edit Product";
    el("productSubmit").innerHTML = "Save Changes";
    el("productCancel").style.display = "block";
    window.scrollTo(0, 0);
}

function cancelProductEdit() {
    editingProductId = null;
    el("productName").value = "";
    el("productCategory").value = "";
    el("productPrice").value = "";
    el("productAvailable").value = "yes";
    el("productFormTitle").innerHTML = "Add Product";
    el("productSubmit").innerHTML = "Add Product";
    el("productCancel").style.display = "none";
}

function deleteProduct(id) {
    var product = findById(products, id);
    if (confirm("Delete " + product.name + "?")) {
        apiCall("DELETE", "/api/products/" + id, null, function (result) {
            if (!result.ok) {
                alert(result.body.message);
                return;
            }
            loadProducts();
        });
    }
}

function toggleAvailable(id) {
    var product = findById(products, id);
    apiCall("PUT", "/api/products/" + id, { available: !product.available }, function (result) {
        if (!result.ok) {
            alert(result.body.message);
            return;
        }
        loadProducts();
    });
}

function loadOrderProducts() {
    var select = el("orderProduct");
    var current = select.value;
    var html = '<option value="">Select product</option>';
    for (var i = 0; i < products.length; i++) {
        if (products[i].available) {
            html += '<option value="' + products[i].id + '">' + escapeText(products[i].name) + " - " + money(products[i].price) + "</option>";
        }
    }
    select.innerHTML = html;
    select.value = current;
}

function addToOrder() {
    var productId = el("orderProduct").value;
    var quantity = Number(el("orderQty").value);
    if (productId == "") {
        alert("Please select a product.");
        return;
    }
    if (!(quantity >= 1) || quantity != Math.floor(quantity)) {
        alert("Quantity must be a whole number of at least 1.");
        return;
    }
    var product = findById(products, productId);
    for (var i = 0; i < currentItems.length; i++) {
        if (currentItems[i].productId == product.id) {
            currentItems[i].quantity += quantity;
            showOrder();
            return;
        }
    }
    currentItems.push({ productId: product.id, name: product.name, category: product.category, price: product.price, quantity: quantity });
    el("orderQty").value = 1;
    showOrder();
}

function removeItem(index) {
    var kept = [];
    for (var i = 0; i < currentItems.length; i++) {
        if (i != index) {
            kept.push(currentItems[i]);
        }
    }
    currentItems = kept;
    showOrder();
}

function orderTotal() {
    var total = 0;
    for (var i = 0; i < currentItems.length; i++) {
        total += currentItems[i].price * currentItems[i].quantity;
    }
    return roundTwo(total);
}

function showOrder() {
    var table = el("orderItems");
    if (currentItems.length == 0) {
        table.innerHTML = '<tr><td colspan="5" class="empty">No items added yet.</td></tr>';
    } else {
        var html = "";
        for (var i = 0; i < currentItems.length; i++) {
            var item = currentItems[i];
            html += "<tr>";
            html += "<td>" + escapeText(item.name) + "</td>";
            html += "<td>" + money(item.price) + "</td>";
            html += "<td>" + item.quantity + "</td>";
            html += "<td>" + money(item.price * item.quantity) + "</td>";
            html += '<td><button class="btn-small delete" onclick="removeItem(' + i + ')">Remove</button></td>';
            html += "</tr>";
        }
        table.innerHTML = html;
    }
    el("orderTotal").innerHTML = money(orderTotal());
    updateChange();
}

function updateChange() {
    var paid = Number(el("amountPaid").value);
    var change = paid - orderTotal();
    if (change < 0 || el("amountPaid").value == "") {
        change = 0;
    }
    el("orderChange").innerHTML = money(change);
}

function completeOrder() {
    if (currentItems.length == 0) {
        alert("Add at least one product to the order.");
        return;
    }
    if (el("amountPaid").value == "") {
        alert("Please enter the amount paid.");
        return;
    }
    var paid = Number(el("amountPaid").value);
    var items = [];
    for (var i = 0; i < currentItems.length; i++) {
        items.push({ productId: currentItems[i].productId, quantity: currentItems[i].quantity });
    }
    var data = {
        customer: el("orderCustomer").value.trim(),
        paymentMethod: el("paymentMethod").value,
        email: el("receiptEmail").value.trim(),
        amountPaid: paid,
        items: items
    };
    apiCall("POST", "/api/orders", data, function (result) {
        if (!result.ok) {
            alert(result.body.message);
            return;
        }
        alert("Order completed successfully! Change: " + money(result.body.change_amount));
        currentItems = [];
        el("orderCustomer").value = "";
        el("orderQty").value = 1;
        el("amountPaid").value = "";
        el("receiptEmail").value = "";
        loadOrders();
    });
}

function loadOrders() {
    apiCall("GET", "/api/orders", null, function (result) {
        if (!result.ok) {
            alert(result.body.message);
            return;
        }
        orders = [];
        for (var i = 0; i < result.body.length; i++) {
            var o = result.body[i];
            var items = [];
            for (var j = 0; j < o.order_items.length; j++) {
                var it = o.order_items[j];
                items.push({ name: it.name, category: it.category, price: Number(it.price), quantity: it.quantity });
            }
            orders.push({
                id: o.id,
                customer: o.customer,
                date: o.created_at,
                total: Number(o.total),
                method: o.payment_method,
                paid: Number(o.amount_paid),
                change: Number(o.change_amount),
                items: items
            });
        }
        refreshAll();
    });
}

function showSales() {
    var total = 0;
    for (var i = 0; i < orders.length; i++) {
        total += orders[i].total;
    }
    el("salesTotal").innerHTML = money(total);
    el("salesCount").innerHTML = orders.length;
    var average = 0;
    if (orders.length > 0) {
        average = total / orders.length;
    }
    el("salesAverage").innerHTML = money(average);

    var search = el("salesSearch").value.trim().toLowerCase();
    var html = "";
    var shown = 0;
    for (var j = orders.length - 1; j >= 0; j--) {
        var order = orders[j];
        var text = (order.id + " " + order.customer + " " + itemsText(order) + " " + niceDate(order.date) + " " + dateKey(order.date) + " " + order.method).toLowerCase();
        if (search == "" || text.indexOf(search) != -1) {
            html += "<tr>";
            html += "<td><strong>#" + order.id + "</strong></td>";
            html += "<td>" + escapeText(niceDate(order.date)) + "</td>";
            html += "<td>" + escapeText(order.customer) + "</td>";
            html += "<td>" + escapeText(itemsText(order)) + "</td>";
            html += "<td>" + money(order.total) + "</td>";
            html += '<td><span class="badge ok">' + escapeText(order.method) + "</span></td>";
            html += "<td>" + money(order.change) + "</td>";
            html += "</tr>";
            shown++;
        }
    }
    if (shown == 0) {
        html = '<tr><td colspan="7" class="empty">No matching records.</td></tr>';
    }
    el("salesTable").innerHTML = html;
}

function loadExpenses() {
    apiCall("GET", "/api/expenses", null, function (result) {
        if (!result.ok) {
            alert(result.body.message);
            return;
        }
        expenses = [];
        for (var i = 0; i < result.body.length; i++) {
            var e = result.body[i];
            expenses.push({ id: e.id, date: e.date, category: e.category, description: e.description, amount: Number(e.amount) });
        }
        refreshAll();
    });
}

function showExpenses() {
    var today = todayKey();
    var todayTotal = 0;
    var monthTotal = 0;
    var allTotal = 0;
    for (var i = 0; i < expenses.length; i++) {
        allTotal += expenses[i].amount;
        if (expenses[i].date == today) {
            todayTotal += expenses[i].amount;
        }
        if (expenses[i].date.substring(0, 7) == today.substring(0, 7)) {
            monthTotal += expenses[i].amount;
        }
    }
    el("expToday").innerHTML = money(todayTotal);
    el("expMonth").innerHTML = money(monthTotal);
    el("expAll").innerHTML = money(allTotal);

    var filter = el("expFilter").value;
    var list = [];
    for (var j = 0; j < expenses.length; j++) {
        if (filter == "all" || expenses[j].category == filter) {
            list.push(expenses[j]);
        }
    }
    sortRows(list, "date", true);

    if (list.length == 0) {
        el("expenseTable").innerHTML = '<tr><td colspan="5" class="empty">No expenses recorded.</td></tr>';
        return;
    }
    var html = "";
    for (var k = 0; k < list.length; k++) {
        var e = list[k];
        html += "<tr>";
        html += "<td>" + escapeText(e.date) + "</td>";
        html += "<td>" + escapeText(e.category) + "</td>";
        html += "<td>" + escapeText(e.description) + "</td>";
        html += "<td>" + money(e.amount) + "</td>";
        html += '<td><button class="btn-small edit" onclick="editExpense(' + e.id + ')">Edit</button> ';
        html += '<button class="btn-small delete" onclick="deleteExpense(' + e.id + ')">Delete</button></td>';
        html += "</tr>";
    }
    el("expenseTable").innerHTML = html;
}

function saveExpense() {
    var date = el("expDate").value;
    var category = el("expCategory").value;
    var description = el("expDesc").value.trim();
    var amount = Number(el("expAmount").value);
    if (date == "" || description == "" || !(amount > 0)) {
        alert("Please enter valid expense information.");
        return false;
    }
    var data = { date: date, category: category, description: description, amount: amount };
    if (editingExpenseId == null) {
        apiCall("POST", "/api/expenses", data, function (result) {
            if (!result.ok) {
                alert(result.body.message);
                return;
            }
            alert("Expense added successfully!");
            cancelExpenseEdit();
            loadExpenses();
        });
    } else {
        apiCall("PUT", "/api/expenses/" + editingExpenseId, data, function (result) {
            if (!result.ok) {
                alert(result.body.message);
                return;
            }
            alert("Expense updated successfully!");
            cancelExpenseEdit();
            loadExpenses();
        });
    }
    return false;
}

function editExpense(id) {
    var expense = findById(expenses, id);
    editingExpenseId = id;
    el("expDate").value = expense.date;
    el("expCategory").value = expense.category;
    el("expDesc").value = expense.description;
    el("expAmount").value = expense.amount;
    el("expenseFormTitle").innerHTML = "Edit Expense";
    el("expenseSubmit").innerHTML = "Save Changes";
    el("expenseCancel").style.display = "block";
    window.scrollTo(0, 0);
}

function cancelExpenseEdit() {
    editingExpenseId = null;
    el("expDate").value = todayKey();
    el("expCategory").value = "Ingredients";
    el("expDesc").value = "";
    el("expAmount").value = "";
    el("expenseFormTitle").innerHTML = "Add Expense";
    el("expenseSubmit").innerHTML = "Add Expense";
    el("expenseCancel").style.display = "none";
}

function deleteExpense(id) {
    var expense = findById(expenses, id);
    if (confirm("Delete the expense '" + expense.description + "'?")) {
        apiCall("DELETE", "/api/expenses/" + id, null, function (result) {
            if (!result.ok) {
                alert(result.body.message);
                return;
            }
            loadExpenses();
        });
    }
}

function loadIngredients() {
    apiCall("GET", "/api/ingredients", null, function (result) {
        if (!result.ok) {
            alert(result.body.message);
            return;
        }
        ingredients = [];
        for (var i = 0; i < result.body.length; i++) {
            var r = result.body[i];
            ingredients.push({ id: r.id, name: r.name, unit: r.unit, qty: Number(r.qty), min: Number(r.min_level) });
        }
        refreshAll();
    });
}

function loadMovements() {
    apiCall("GET", "/api/stock-movements", null, function (result) {
        if (!result.ok) {
            alert(result.body.message);
            return;
        }
        movements = [];
        for (var i = 0; i < result.body.length; i++) {
            var m = result.body[i];
            var ing = m.ingredients || {};
            movements.push({
                id: m.id,
                date: m.created_at,
                name: ing.name || "(deleted)",
                unit: ing.unit || "",
                type: m.type,
                qty: Number(m.qty),
                note: m.note || ""
            });
        }
        refreshAll();
    });
}

function showStockTab(name) {
    var names = ["overview", "ingredients", "inout", "log"];
    var titles = ["Inventory: Overview", "Inventory: Ingredients", "Inventory: Stock In / Out", "Inventory: Movement Log"];
    var texts = [
        "Monitor ingredients and see what needs restocking.",
        "Add, edit, and remove ingredients.",
        "Record new stock received or stock used.",
        "History of all stock movements."
    ];
    for (var i = 0; i < names.length; i++) {
        el("stock-" + names[i]).style.display = "none";
        el("sub-" + names[i]).className = "sub-btn";
        if (names[i] == name) {
            el("stockTitle").innerHTML = titles[i];
            el("stockSubtitle").innerHTML = texts[i];
        }
    }
    el("stock-" + name).style.display = "block";
    el("sub-" + name).className = "sub-btn active";
    showStock();
}

function showStock() {
    var low = 0;
    var out = 0;
    var needs = [];
    for (var i = 0; i < ingredients.length; i++) {
        if (ingredients[i].qty <= 0) {
            out++;
        } else if (ingredients[i].qty <= ingredients[i].min) {
            low++;
        }
        if (ingredients[i].qty <= ingredients[i].min) {
            needs.push(ingredients[i]);
        }
    }
    el("ingTotal").innerHTML = ingredients.length;
    el("ingLow").innerHTML = low;
    el("ingOut").innerHTML = out;
    sortRows(needs, "qty", false);

    var html = "";
    for (var j = 0; j < needs.length; j++) {
        html += "<tr>";
        html += "<td><strong>" + escapeText(needs[j].name) + "</strong></td>";
        html += "<td>" + quantityText(needs[j].qty, needs[j].unit) + "</td>";
        html += "<td>" + quantityText(needs[j].min, needs[j].unit) + "</td>";
        html += "<td>" + statusBadge(needs[j]) + "</td>";
        html += '<td><button class="btn-small edit" onclick="goToStockIn(' + needs[j].id + ')">Stock In</button></td>';
        html += "</tr>";
    }
    if (needs.length == 0) {
        html = '<tr><td colspan="5" class="empty">Nothing to restock.</td></tr>';
    }
    el("restockTable").innerHTML = html;

    var recent = "";
    var count = 0;
    for (var k = 0; k < movements.length && count < 6; k++) {
        var m = movements[k];
        var sign = "+";
        var style = "in";
        if (m.type == "out") {
            sign = "-";
            style = "out";
        }
        recent += '<div class="move-row">';
        recent += '<span class="dot ' + style + '"></span>';
        recent += "<div><strong>" + escapeText(m.name) + "</strong><small>" + escapeText(niceDate(m.date)) + "</small></div>";
        recent += '<em class="' + style + '">' + sign + quantityText(m.qty, m.unit) + "</em>";
        recent += "</div>";
        count++;
    }
    if (count == 0) {
        recent = '<p class="empty">No movements yet.</p>';
    }
    el("recentMoves").innerHTML = recent;

    var table = "";
    for (var n = 0; n < ingredients.length; n++) {
        var ing = ingredients[n];
        table += "<tr>";
        table += "<td><strong>" + escapeText(ing.name) + "</strong></td>";
        table += "<td>" + quantityText(ing.qty, ing.unit) + "</td>";
        table += "<td>" + quantityText(ing.min, ing.unit) + "</td>";
        table += "<td>" + statusBadge(ing) + "</td>";
        table += '<td><button class="btn-small edit" onclick="editIngredient(' + ing.id + ')">Edit</button> ';
        table += '<button class="btn-small delete" onclick="deleteIngredient(' + ing.id + ')">Delete</button></td>';
        table += "</tr>";
    }
    if (ingredients.length == 0) {
        table = '<tr><td colspan="5" class="empty">No ingredients added.</td></tr>';
    }
    el("ingredientTable").innerHTML = table;

    var select = el("ioIngredient");
    var chosen = select.value;
    var options = "";
    for (var p = 0; p < ingredients.length; p++) {
        options += '<option value="' + ingredients[p].id + '">' + escapeText(ingredients[p].name) + "</option>";
    }
    if (ingredients.length == 0) {
        options = '<option value="">Add an ingredient first</option>';
    }
    select.innerHTML = options;
    select.value = chosen;
    showCurrentStock();

    showLog();
}

function showLog() {
    var search = el("logSearch").value.trim().toLowerCase();
    var type = el("logType").value;
    var html = "";
    var shown = 0;
    for (var i = 0; i < movements.length && shown < 200; i++) {
        var m = movements[i];
        var typeOk = true;
        if (type == "in" && m.type == "out") {
            typeOk = false;
        }
        if (type == "out" && m.type != "out") {
            typeOk = false;
        }
        var text = (m.name + " " + m.note).toLowerCase();
        if (typeOk && (search == "" || text.indexOf(search) != -1)) {
            var label = "Stock In";
            if (m.type == "out") {
                label = "Stock Out";
            }
            if (m.type == "initial") {
                label = "Starting stock";
            }
            html += "<tr>";
            html += "<td>" + escapeText(niceDate(m.date)) + "</td>";
            html += "<td>" + escapeText(m.name) + "</td>";
            html += "<td>" + label + "</td>";
            html += "<td>" + quantityText(m.qty, m.unit) + "</td>";
            html += "<td>" + escapeText(m.note) + "</td>";
            html += "</tr>";
            shown++;
        }
    }
    if (shown == 0) {
        html = '<tr><td colspan="5" class="empty">No movements recorded.</td></tr>';
    }
    el("logTable").innerHTML = html;
}

function saveIngredient() {
    var name = el("ingName").value.trim();
    var unit = el("ingUnit").value.trim();
    var qty = Number(el("ingQty").value);
    var min = Number(el("ingMin").value);
    if (name == "" || unit == "" || qty < 0 || min < 0) {
        alert("Please enter valid ingredient information.");
        return false;
    }
    var data = { name: name, unit: unit, qty: qty, min: min };
    apiCall("POST", "/api/ingredients", data, function (result) {
        if (!result.ok) {
            alert(result.body.message);
            return;
        }
        el("ingName").value = "";
        el("ingUnit").value = "";
        el("ingQty").value = "";
        el("ingMin").value = "";
        loadIngredients();
        loadMovements();
    });
    return false;
}

function editIngredient(id) {
    var ingredient = findById(ingredients, id);
    var name = prompt("Ingredient name:", ingredient.name);
    if (name == null || name.trim() == "") {
        return;
    }
    var min = prompt("Low-stock level (" + ingredient.unit + "):", ingredient.min);
    if (min == null || isNaN(Number(min)) || Number(min) < 0 || min.trim() == "") {
        alert("Invalid low-stock level.");
        return;
    }
    apiCall("PUT", "/api/ingredients/" + id, { name: name.trim(), min: Number(min) }, function (result) {
        if (!result.ok) {
            alert(result.body.message);
            return;
        }
        loadIngredients();
    });
}

function deleteIngredient(id) {
    var ingredient = findById(ingredients, id);
    if (confirm("Delete " + ingredient.name + "? Its stock history will also be deleted.")) {
        apiCall("DELETE", "/api/ingredients/" + id, null, function (result) {
            if (!result.ok) {
                alert(result.body.message);
                return;
            }
            loadIngredients();
            loadMovements();
        });
    }
}

function showCurrentStock() {
    var ingredient = findById(ingredients, el("ioIngredient").value);
    if (ingredient == null) {
        el("ioCurrent").innerHTML = "";
    } else {
        el("ioCurrent").innerHTML = "Current stock: " + quantityText(ingredient.qty, ingredient.unit);
    }
}

function goToStockIn(id) {
    showStockTab("inout");
    el("ioIngredient").value = id;
    el("ioType").value = "in";
    showCurrentStock();
    el("ioQty").focus();
}

function saveMovement() {
    var ingredient = findById(ingredients, el("ioIngredient").value);
    var type = el("ioType").value;
    var qty = Number(el("ioQty").value);
    var note = el("ioNote").value.trim();
    if (ingredient == null || !(qty > 0)) {
        alert("Choose an ingredient and enter a valid quantity.");
        return false;
    }
    if (type == "out" && qty > ingredient.qty) {
        alert("Only " + ingredient.qty + " " + ingredient.unit + " available.");
        return false;
    }
    var data = { ingredientId: ingredient.id, type: type, qty: qty, note: note };
    apiCall("POST", "/api/stock-movements", data, function (result) {
        if (!result.ok) {
            alert(result.body.message);
            return;
        }
        el("ioQty").value = "";
        el("ioNote").value = "";
        el("ioMessage").innerHTML = "Saved. " + ingredient.name + " is now " + quantityText(result.body.newQty, ingredient.unit) + ".";
        loadIngredients();
        loadMovements();
    });
    return false;
}

function inPeriod(key, period) {
    if (period == "all") {
        return true;
    }
    if (period == "today") {
        return key == todayKey();
    }
    return key.substring(0, 7) == todayKey().substring(0, 7);
}

var lineChart = null;
var donutChart = null;
var barChart = null;
var barMode = "month";
var chartColors = ["#f78e55", "#97663e", "#55150d", "#b3261e", "#e8c9a8", "#7c2d12"];

function shortDay(key) {
    var parts = key.split("-");
    return monthNames[Number(parts[1]) - 1] + " " + Number(parts[2]);
}

function inPreviousPeriod(key, period) {
    if (period == "today") {
        var yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        return key == dateKey(yesterday);
    }
    if (period == "month") {
        var now = new Date();
        var last = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return key.substring(0, 7) == dateKey(last).substring(0, 7);
    }
    return false;
}

function showNote(id, current, previous, higherIsGood, period) {
    var box = el(id);
    if (period == "all" || previous <= 0) {
        box.innerHTML = "";
        return;
    }
    var percent = ((current - previous) / previous) * 100;
    var arrow = "▲";
    var good = higherIsGood;
    if (percent < 0) {
        arrow = "▼";
        good = !higherIsGood;
    }
    var when = "last month";
    if (period == "today") {
        when = "yesterday";
    }
    box.innerHTML = arrow + " " + Math.abs(percent).toFixed(1) + "% vs " + when;
    if (good) {
        box.className = "note up";
    } else {
        box.className = "note down";
    }
}

function chartsReady() {
    if (typeof Chart == "undefined") {
        el("chartWarning").style.display = "block";
        return false;
    }
    el("chartWarning").style.display = "none";
    return true;
}

function drawLineChart() {
    var labels = [];
    var salesData = [];
    var expenseData = [];
    for (var i = 13; i >= 0; i--) {
        var day = new Date();
        day.setDate(day.getDate() - i);
        var key = dateKey(day);
        var sales = 0;
        var spent = 0;
        for (var j = 0; j < orders.length; j++) {
            if (dateKey(orders[j].date) == key) {
                sales += orders[j].total;
            }
        }
        for (var k = 0; k < expenses.length; k++) {
            if (expenses[k].date == key) {
                spent += expenses[k].amount;
            }
        }
        labels.push(shortDay(key));
        salesData.push(sales);
        expenseData.push(spent);
    }

    if (lineChart != null) {
        lineChart.destroy();
    }
    lineChart = new Chart(el("lineChart"), {
        type: "line",
        data: {
            labels: labels,
            datasets: [
                {
                    label: "Sales",
                    data: salesData,
                    borderColor: "#f78e55",
                    backgroundColor: "rgba(247, 142, 85, 0.2)",
                    fill: true,
                    tension: 0.4
                },
                {
                    label: "Expenses",
                    data: expenseData,
                    borderColor: "#97663e",
                    backgroundColor: "rgba(151, 102, 62, 0.2)",
                    fill: true,
                    tension: 0.4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: { y: { beginAtZero: true } }
        }
    });
}

function drawDonutChart(rows) {
    sortRows(rows, "value", true);
    var labels = [];
    var values = [];
    var colors = [];
    for (var i = 0; i < rows.length && i < 6; i++) {
        labels.push(rows[i].label);
        values.push(rows[i].value);
        colors.push(chartColors[i]);
    }
    if (rows.length == 0) {
        labels.push("No data yet");
        values.push(1);
        colors.push("#e3ece4");
    }

    if (donutChart != null) {
        donutChart.destroy();
    }
    donutChart = new Chart(el("donutChart"), {
        type: "doughnut",
        data: {
            labels: labels,
            datasets: [{ data: values, backgroundColor: colors }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "60%",
            plugins: { legend: { position: "bottom" } }
        }
    });
}

function getBarData() {
    var labels = [];
    var values = [];
    var todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    if (barMode == "week") {
        for (var w = 7; w >= 0; w--) {
            var start = new Date();
            start.setDate(start.getDate() - (w * 7 + 6));
            labels.push(shortDay(dateKey(start)));
            values.push(0);
        }
        for (var i = 0; i < orders.length; i++) {
            var orderDay = new Date(orders[i].date);
            orderDay.setHours(0, 0, 0, 0);
            var daysAgo = Math.round((todayStart - orderDay) / 86400000);
            if (daysAgo >= 0 && daysAgo < 56) {
                values[7 - Math.floor(daysAgo / 7)] += orders[i].total;
            }
        }
    }

    if (barMode == "month") {
        var keys = [];
        for (var m = 5; m >= 0; m--) {
            var first = new Date(todayStart.getFullYear(), todayStart.getMonth() - m, 1);
            keys.push(dateKey(first).substring(0, 7));
            labels.push(monthNames[first.getMonth()]);
            values.push(0);
        }
        for (var j = 0; j < orders.length; j++) {
            var monthKey = dateKey(orders[j].date).substring(0, 7);
            for (var k = 0; k < keys.length; k++) {
                if (keys[k] == monthKey) {
                    values[k] += orders[j].total;
                }
            }
        }
    }

    if (barMode == "year") {
        var rows = [];
        for (var n = 0; n < orders.length; n++) {
            var year = dateKey(orders[n].date).substring(0, 4);
            getRow(rows, year, year).value += orders[n].total;
        }
        sortRows(rows, "key", false);
        for (var p = 0; p < rows.length; p++) {
            labels.push(rows[p].label);
            values.push(rows[p].value);
        }
    }

    return { labels: labels, values: values };
}

function drawBarChart() {
    var data = getBarData();
    if (barChart != null) {
        barChart.destroy();
    }
    barChart = new Chart(el("barChart"), {
        type: "bar",
        data: {
            labels: data.labels,
            datasets: [{
                label: "Sales (₱)",
                data: data.values,
                backgroundColor: "#f78e55",
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: { y: { beginAtZero: true } },
            plugins: { legend: { display: false } }
        }
    });
}

function setBarMode(mode) {
    barMode = mode;
    var names = ["week", "month", "year"];
    var texts = ["Total sales per week", "Total sales per month", "Total sales per year"];
    for (var i = 0; i < names.length; i++) {
        el("barTab-" + names[i]).className = "tab-btn";
        if (names[i] == mode) {
            el("barTab-" + names[i]).className = "tab-btn active";
            el("barSub").innerHTML = texts[i];
        }
    }
    if (chartsReady()) {
        drawBarChart();
    }
}

function showDashboard() {
    var period = el("dashPeriod").value;
    var revenue = 0;
    var orderCount = 0;
    var spent = 0;
    var prevRevenue = 0;
    var prevOrders = 0;
    var prevSpent = 0;
    var categoryRows = [];
    var recent = "";
    var recentCount = 0;

    for (var i = 0; i < orders.length; i++) {
        var order = orders[i];
        var key = dateKey(order.date);
        if (inPeriod(key, period)) {
            revenue += order.total;
            orderCount++;
            for (var j = 0; j < order.items.length; j++) {
                var item = order.items[j];
                var categoryRow = getRow(categoryRows, item.category, item.category);
                categoryRow.value += item.price * item.quantity;
            }
        }
        if (inPreviousPeriod(key, period)) {
            prevRevenue += order.total;
            prevOrders++;
        }
    }

    for (var n = 0; n < expenses.length; n++) {
        if (inPeriod(expenses[n].date, period)) {
            spent += expenses[n].amount;
        }
        if (inPreviousPeriod(expenses[n].date, period)) {
            prevSpent += expenses[n].amount;
        }
    }

    el("dashRevenue").innerHTML = money(revenue);
    el("dashExpenses").innerHTML = money(spent);
    el("dashNet").innerHTML = money(revenue - spent);
    el("dashOrders").innerHTML = orderCount;
    showNote("noteRevenue", revenue, prevRevenue, true, period);
    showNote("noteExpenses", spent, prevSpent, false, period);
    showNote("noteNet", revenue - spent, prevRevenue - prevSpent, true, period);
    showNote("noteOrders", orderCount, prevOrders, true, period);

    for (var k = orders.length - 1; k >= 0 && recentCount < 6; k--) {
        if (inPeriod(dateKey(orders[k].date), period)) {
            recent += "<tr>";
            recent += "<td><strong>#" + orders[k].id + "</strong></td>";
            recent += "<td>" + escapeText(orders[k].customer) + "</td>";
            recent += "<td>" + escapeText(itemsText(orders[k])) + "</td>";
            recent += "<td>" + money(orders[k].total) + "</td>";
            recent += '<td><span class="badge ok">' + escapeText(orders[k].method) + "</span></td>";
            recent += "</tr>";
            recentCount++;
        }
    }
    if (recentCount == 0) {
        recent = '<tr><td colspan="5" class="empty">No orders in this period.</td></tr>';
    }
    el("dashRecent").innerHTML = recent;

    var needs = [];
    for (var p = 0; p < ingredients.length; p++) {
        if (ingredients[p].qty <= ingredients[p].min) {
            needs.push(ingredients[p]);
        }
    }
    sortRows(needs, "qty", false);
    needs = firstRows(needs, 5);
    var low = "";
    for (var q = 0; q < needs.length; q++) {
        low += "<tr>";
        low += "<td><strong>" + escapeText(needs[q].name) + "</strong></td>";
        low += "<td>" + quantityText(needs[q].qty, needs[q].unit) + "</td>";
        low += "<td>" + statusBadge(needs[q]) + "</td>";
        low += "</tr>";
    }
    if (needs.length == 0) {
        low = '<tr><td colspan="3" class="empty">All ingredients are well stocked.</td></tr>';
    }
    el("dashLow").innerHTML = low;

    if (chartsReady()) {
        drawLineChart();
        drawDonutChart(categoryRows);
        drawBarChart();
    }
}

function periodTable(rows, bodyId, isMonth) {
    sortRows(rows, "key", true);
    var html = "";
    for (var i = 0; i < rows.length && i < 31; i++) {
        var r = rows[i];
        var net = r.sales - r.expenses;
        var label = dayName(r.key);
        if (isMonth) {
            label = monthName(r.key);
        }
        var style = "";
        if (net < 0) {
            style = ' class="negative"';
        }
        html += "<tr>";
        html += "<td>" + label + "</td>";
        html += "<td>" + r.orders + "</td>";
        html += "<td>" + money(r.sales) + "</td>";
        html += "<td>" + money(r.expenses) + "</td>";
        html += "<td" + style + "><strong>" + money(net) + "</strong></td>";
        html += "</tr>";
    }
    if (rows.length == 0) {
        html = '<tr><td colspan="5" class="empty">No data available.</td></tr>';
    }
    el(bodyId).innerHTML = html;
}

function showReports() {
    var sales = 0;
    var spent = 0;
    var dailyRows = [];
    var monthlyRows = [];
    var bestRows = [];
    var expenseRows = [];

    for (var i = 0; i < orders.length; i++) {
        var order = orders[i];
        var key = dateKey(order.date);
        sales += order.total;
        var day = getRow(dailyRows, key, key);
        day.orders++;
        day.sales += order.total;
        var month = getRow(monthlyRows, key.substring(0, 7), key.substring(0, 7));
        month.orders++;
        month.sales += order.total;
        for (var j = 0; j < order.items.length; j++) {
            var item = order.items[j];
            var best = getRow(bestRows, item.name, item.name);
            best.qty += item.quantity;
            best.sales += item.price * item.quantity;
        }
    }

    for (var k = 0; k < expenses.length; k++) {
        var expense = expenses[k];
        spent += expense.amount;
        getRow(dailyRows, expense.date, expense.date).expenses += expense.amount;
        getRow(monthlyRows, expense.date.substring(0, 7), expense.date.substring(0, 7)).expenses += expense.amount;
        var cat = getRow(expenseRows, expense.category, expense.category);
        cat.count++;
        cat.value += expense.amount;
    }

    var net = sales - spent;
    var margin = "0%";
    if (sales > 0) {
        margin = ((net / sales) * 100).toFixed(1) + "%";
    }
    el("repSales").innerHTML = money(sales);
    el("repExpenses").innerHTML = money(spent);
    el("repNet").innerHTML = money(net);
    el("repMargin").innerHTML = margin;

    periodTable(dailyRows, "repDaily", false);
    periodTable(monthlyRows, "repMonthly", true);

    sortRows(bestRows, "qty", true);
    var bestHtml = "";
    for (var n = 0; n < bestRows.length && n < 10; n++) {
        bestHtml += "<tr>";
        bestHtml += "<td>" + (n + 1) + "</td>";
        bestHtml += "<td>" + escapeText(bestRows[n].label) + "</td>";
        bestHtml += "<td>" + bestRows[n].qty + "</td>";
        bestHtml += "<td>" + money(bestRows[n].sales) + "</td>";
        bestHtml += "</tr>";
    }
    if (bestRows.length == 0) {
        bestHtml = '<tr><td colspan="4" class="empty">No sales yet.</td></tr>';
    }
    el("repBest").innerHTML = bestHtml;

    sortRows(expenseRows, "value", true);
    var expHtml = "";
    for (var p = 0; p < expenseRows.length; p++) {
        var share = 0;
        if (spent > 0) {
            share = (expenseRows[p].value / spent) * 100;
        }
        expHtml += "<tr>";
        expHtml += "<td>" + escapeText(expenseRows[p].label) + "</td>";
        expHtml += "<td>" + expenseRows[p].count + "</td>";
        expHtml += "<td>" + money(expenseRows[p].value) + "</td>";
        expHtml += "<td>" + share.toFixed(1) + "%</td>";
        expHtml += "</tr>";
    }
    if (expenseRows.length == 0) {
        expHtml = '<tr><td colspan="4" class="empty">No expenses recorded.</td></tr>';
    }
    el("repExpenseCat").innerHTML = expHtml;
}

function startPage() {
    applyRole();
    loadCategories();
    loadProducts();
    loadOrders();
    loadExpenses();
    loadIngredients();
    loadMovements();
    if (sessionStorage.getItem("restovaRole") == "Cashier") {
        showPage("orders");
    } else {
        showPage("dashboard");
    }
}

el("expDate").value = todayKey();
startPage();