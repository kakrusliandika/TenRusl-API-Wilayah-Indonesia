<?php 
include 'koneksi_api_wilayah.php';
 
$data = $_POST['data'];
$id = $_POST['id'];

?>
<?php 
if($data == "kabupaten"){
?>
Kabupaten/Kota
<select id="form_kab" class="form-select" aria-label="Pilih Kabupaten">
    <option value="">Pilih Kabupaten/Kota</option>
    <?php 
		$query_kabupaten = mysqli_query($koneksi, "SELECT * FROM api_kabupaten WHERE provinsi_id='$id' ");
 
		while($kabupaten = mysqli_fetch_array($query_kabupaten)){
	?>
    <option value="<?php echo $kabupaten['id']; ?>"><?php echo $kabupaten['name']; ?></option>
    <?php 
		}
	?>
</select>

<?php 
}else if($data == "kecamatan"){ 
	?>
<select id="form_kec">
    <option value="">Pilih Kecamatan</option>
    <?php 
		$query_kecamatan = mysqli_query($koneksi, "SELECT * FROM api_kecamatan WHERE kabupaten_id='$id' ");
 
		while($kecamatan = mysqli_fetch_array($query_kecamatan)){
	?>
    <option value="<?php echo $kecamatan['id']; ?>"><?php echo $kecamatan['name']; ?></option>
    <?php 
		}
	?>
</select>

<?php 
}else if($data == "desa"){ 
	?>

<select id="form_kel">
    <option value="">Pilih Kelurahan/Desa</option>
    <?php 
		$query_kelurahan = mysqli_query($koneksi, "SELECT * FROM api_kelurahan WHERE kecamatan_id='$id' ");
 
		while($kelurahan = mysqli_fetch_array($query_kelurahan)){
	?>
    <option value="<?php echo $kelurahan['id']; ?>"><?php echo $kelurahan['name']; ?></option>
    <?php 
		}
	?>
</select>

<?php 
 
}
?>