CREATE DATABASE IF NOT EXISTS fitness_app;
USE fitness_app;

CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100),
    email VARCHAR(255) UNIQUE,
    password VARCHAR(255)
);
