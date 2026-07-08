<?php 
include 'koneksi_api_wilayah.php';
?>

<!DOCTYPE html>
<html>

<head>
    <title>Data API Wilayah Indonesia 2024</title>
    <script src="https://ajax.googleapis.com/ajax/libs/jquery/3.7.1/jquery.min.js"></script>
</head>

<body>
    <select id="form_prov" class="form-select" aria-label="Pilih Provinsi">
        <option value="">
            Pilih Provinsi
        </option>
        <?php 
	$query_provinsi = mysqli_query($koneksi, "SELECT * FROM api_provinsi");
    // Display data
    while ($provinsi = mysqli_fetch_array($query_provinsi)){
    ?>
        <option value="<?php echo $provinsi['id'];?>">
            <?php echo $provinsi['name'];?>
        </option>
        <?php 
    }
    ?>
    </select>


    <select id="form_kab" class="form-select" aria-label="Pilih Kabupaten">

    </select>



    <select id="form_kec" class="form-select" aria-label="Pilih Kecamatan">

    </select>



    <select id="form_des" class="form-select" aria-label="Pilih Kelurahan"></select>

    </select>


    <script type="text/javascript">
    $(document).ready(function() {

        // sembunyikan form kabupaten, kecamatan dan desa
        $("#form_kab").hide();
        $("#form_kec").hide();
        $("#form_des").hide();

        // ambil data kabupaten ketika data memilih provinsi
        $('body').on("change", "#form_prov", function() {
            var id = $(this).val();
            var data = "id=" + id + "&data=kabupaten";
            $.ajax({
                type: 'POST',
                url: "get_daerah.php",
                data: data,
                success: function(hasil) {
                    $("#form_kab").html(hasil);
                    $("#form_kab").show();
                    $("#form_kec").hide();
                    $("#form_des").hide();
                }
            });
        });

        // ambil data kecamatan/kota ketika data memilih kabupaten
        $('body').on("change", "#form_kab", function() {
            var id = $(this).val();
            var data = "id=" + id + "&data=kecamatan";
            $.ajax({
                type: 'POST',
                url: "get_daerah.php",
                data: data,
                success: function(hasil) {
                    $("#form_kec").html(hasil);
                    $("#form_kec").show();
                    $("#form_des").hide();
                }
            });
        });

        // ambil data desa ketika data memilih kecamatan/kota
        $('body').on("change", "#form_kec", function() {
            var id = $(this).val();
            var data = "id=" + id + "&data=desa";
            $.ajax({
                type: 'POST',
                url: "get_daerah.php",
                data: data,
                success: function(hasil) {
                    $("#form_des").html(hasil);
                    $("#form_des").show();
                }
            });
        });


    });
    </script>
</body>

</html>