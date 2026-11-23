<?php
// ==============================================================================
// CONFIGURACIÓN DE CONEXIÓN A BASE DE DATOS (PDO)
// Soporta PostgreSQL o MySQL para XAMPP
// ==============================================================================

$host = 'localhost';
$port = '5432'; // 5432 para PostgreSQL, 3306 para MySQL
$db   = 'interntrack_db';
$user = 'postgres';
$pass = 'postgres';
$charset = 'utf8mb4';

try {
    // Para PostgreSQL:
    $dsn = "pgsql:host=$host;port=$port;dbname=$db";
    
    // Si prefieres MySQL en XAMPP, simplemente descomenta la siguiente línea:
    // $dsn = "mysql:host=$host;port=3306;dbname=$db;charset=$charset";

    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
} catch (\PDOException $e) {
    // En entorno de desarrollo se muestra el error de conexión
    die("Error de conexión a la base de datos: " . $e->getMessage());
}
