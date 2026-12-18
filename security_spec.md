# Especificación de Seguridad Firestore

## 1. Invariantes de Datos
1. **Aislamiento total por propietario:** Cada documento en `users`, `clients`, `suppliers`, `sales`, `sales/{saleId}/payments` y `expenses` pertenece estrictamente a `request.auth.uid`. Nadie más puede leer, listar, crear, actualizar ni eliminar documentos ajenos.
2. **Correo verificado:** Todas las operaciones de escritura requieren `request.auth.token.email_verified == true`.
3. **Identidad inmutable:** `ownerId` y `createdAt` nunca pueden modificarse después de crearse.
4. **Integridad temporal:** `createdAt` y `updatedAt` se exigen iguales a `request.time`.
5. **Integridad financiera de ventas:** `extraCostTotal == shippingCost + packagingCost + commissionCost`, `netProfit == salePrice - costPrice - extraCostTotal`, `balanceDue == salePrice - amountPaid`, y `0 <= amountPaid <= salePrice`.
6. **Master Gate en abonos:** Un abono en `/sales/{saleId}/payments/{paymentId}` solo puede existir si su venta padre `/sales/{saleId}` existe y pertenece al mismo `ownerId`.
7. **IDs endurecidos y límites de tamaño:** Todos los IDs cumplen `^[a-zA-Z0-9_-]+$` (≤ 128 chars) y todos los textos tienen límites explícitos `size()`.

## 2. "Dirty Dozen" Payloads (Pruebas Adversariales)
1. **Identity Spoofing en Venta:** Crear venta con `ownerId: "otro_usuario"` → DENEGADO.
2. **Shadow Field Injection:** Crear cliente incluyendo campo extra `isAdmin: true` → DENEGADO (`hasOnly`).
3. **ID Poisoning:** Crear gasto con ID de 300 caracteres o con espacios/símbolos → DENEGADO (`isValidId`).
4. **Unverified Write:** Crear venta con usuario cuyo token tiene `email_verified: false` → DENEGADO.
5. **Financial Tampering:** Crear venta con `salePrice: 100000`, `costPrice: 60000`, `extraCostTotal: 0`, `netProfit: 999999` → DENEGADO.
6. **Overpayment Bypass:** Crear venta con `salePrice: 100000`, `amountPaid: 150000`, `balanceDue: -50000` → DENEGADO.
7. **Status Injection:** Actualizar venta con `status: "enviado"` (no permitido; solo `pendiente` o `entregado`) → DENEGADO.
8. **Blanket List Scraping:** Listar `/clients` sin `where('ownerId', '==', uid)` → DENEGADO.
9. **Orphan Payment:** Crear abono bajo `/sales/no_existe/payments/p1` → DENEGADO (`exists` Master Gate).
10. **Cross-Owner Payment Read:** Leer `/sales/venta_ajena/payments/p1` → DENEGADO.
11. **Timestamp Forgery:** Crear gasto con `createdAt` enviado manualmente por cliente distinto de `request.time` → DENEGADO.
12. **Immutable Field Mutation:** Actualizar venta intentando cambiar `ownerId` o `createdAt` → DENEGADO.
