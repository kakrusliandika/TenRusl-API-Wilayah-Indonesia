<?php 
$host="localhost"; 
$user="root"; 
$password=""; 
$database="db_api_wilayah2024";
$koneksi = mysqli_connect($host, $user, $password, $database);
//cek koneksi 
if($koneksi){ 
}else{ 
echo "gagal koneksi"; 
}

?>