/* Educ'Assure : allègement des fichiers avant envoi (photos et PDF scannés).
   Partagé par l'espace client et l'espace agence. */
(function(){
  // Réduit les photos (JPG/PNG/WEBP) à 2000 px max en JPEG qualité 0,82 : 4 Mo -> ~500 Ko
  // Optimisation des fichiers avant envoi : plus de dossiers tiennent dans l'espace de stockage
  function compressImage(f){
    return new Promise(function(res){
      if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 300*1024) return res(f);
      var img = new Image(), url = URL.createObjectURL(f);
      img.onload = function(){
        var k = Math.min(1, 1600 / Math.max(img.width, img.height));
        var c = document.createElement("canvas"); c.width = Math.round(img.width*k); c.height = Math.round(img.height*k);
        var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0,0,c.width,c.height); x.drawImage(img,0,0,c.width,c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function(bl){
          if (!bl || bl.size >= f.size) return res(f);
          res(new File([bl], f.name.replace(/\.(png|webp|jpe?g)$/i,"") + ".jpg", { type: "image/jpeg" }));
        }, "image/jpeg", 0.75);
      };
      img.onerror = function(){ URL.revokeObjectURL(url); res(f); };
      img.src = url;
    });
  }
  function loadJs(src, ok){
    if (ok()) return Promise.resolve();
    return new Promise(function(res, rej){ var sc = document.createElement("script"); sc.src = src; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
  }
  // PDF scannés lourds : chaque page est ré-encodée en JPEG (≈ 150 ppp), puis le PDF est reconstruit.
  // On garde l'original si le gain est faible ou en cas de problème.
  function compressPdf(f, onStep){
    if (!/\.pdf$/i.test(f.name) || f.size < 800*1024) return Promise.resolve(f);
    var CDN = "https://cdnjs.cloudflare.com/ajax/libs/";
    return Promise.all([
      loadJs(CDN + "pdf.js/3.11.174/pdf.min.js", function(){ return !!window.pdfjsLib; }),
      loadJs(CDN + "jspdf/2.5.1/jspdf.umd.min.js", function(){ return !!(window.jspdf && window.jspdf.jsPDF); })
    ]).then(function(){
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = CDN + "pdf.js/3.11.174/pdf.worker.min.js";
      return f.arrayBuffer();
    }).then(function(buf){
      return window.pdfjsLib.getDocument({ data: buf }).promise;
    }).then(function(pdf){
      if (pdf.numPages > 15) return f;
      var out = null, i = 0;
      function page(){
        if (i >= pdf.numPages) return Promise.resolve();
        i++; if (onStep) onStep(i, pdf.numPages);
        return pdf.getPage(i).then(function(pg){
          var v1 = pg.getViewport({ scale: 1 }), sc = Math.min(2, 1600 / Math.max(v1.width, v1.height)), vp = pg.getViewport({ scale: sc });
          var c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
          var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
          return pg.render({ canvasContext: x, viewport: vp }).promise.then(function(){
            var w = v1.width, h = v1.height, o = w > h ? "l" : "p";
            if (!out) out = new window.jspdf.jsPDF({ unit: "pt", format: [w, h], orientation: o, compress: true });
            else out.addPage([w, h], o);
            out.addImage(c.toDataURL("image/jpeg", 0.72), "JPEG", 0, 0, w, h);
            c.width = c.height = 0;
            return page();
          });
        });
      }
      return page().then(function(){
        var bl = out.output("blob");
        if (!bl || bl.size > f.size * 0.75) return f;
        return new File([bl], f.name, { type: "application/pdf" });
      });
    }).catch(function(){ return f; });
  }
  function compress(f, onStep){ return /\.pdf$/i.test(f.name) ? compressPdf(f, onStep) : compressImage(f); }
  window.EA_COMPRESS = compress;
})();
