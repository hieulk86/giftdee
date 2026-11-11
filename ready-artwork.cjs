const petals=(a,b)=>Array.from({length:8},(_,i)=>`<ellipse cx="300" cy="190" rx="42" ry="95" fill="${i%2?a:b}" transform="rotate(${i*45} 300 300)"/>`).join('');
module.exports=function(index,engraved=false){
 const designs=[
 petals('#ff9d4d','#ff6600')+'<circle cx="300" cy="300" r="58" fill="#f3ce52"/><path d="M300 365v130M300 445q-110 0-100-70 90-10 100 70M300 425q100 0 105-65-90-15-105 65" fill="#005a61"/>',
 '<circle cx="300" cy="230" r="95" fill="#ffaf52"/><path d="M60 400q120-160 240 0 120-160 240 0v100H60" fill="#005a61"/><path d="M60 430q120-100 240 0 120-100 240 0" fill="none" stroke="#82bbb0" stroke-width="24"/>',
 '<path d="M300 450C40 300 100 100 220 160q65 20 80 80 20-60 80-80 120-60 180 140-20 120-260 150" fill="#e96b77"/><path d="M170 470h260" stroke="#005a61" stroke-width="12"/>',
 '<rect x="155" y="230" width="250" height="190" rx="30" fill="#005a61"/><path d="M405 250h30q110 80-30 125" fill="none" stroke="#ff6600" stroke-width="30"/><path d="M220 170q-30-35 0-70M290 170q-30-35 0-70M360 170q-30-35 0-70" stroke="#ffaf52" stroke-width="15" fill="none"/><path d="M120 465h370" stroke="#005a61" stroke-width="20"/>',
 '<ellipse cx="300" cy="370" rx="115" ry="90" fill="#005a61"/>'+[[160,240],[255,185],[345,185],[440,240]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="45" ry="58" fill="#ff9d4d"/>`).join(''),
 '<path d="M140 400V170l100 65q60-25 120 0l100-65v230q-160 130-320 0" fill="#ffaf52"/><path d="M210 330h45M345 330h45M290 365l10 15 10-15" stroke="#005a61" stroke-width="12" fill="none"/><path d="M260 430q40 25 80 0" fill="none" stroke="#005a61" stroke-width="12"/>',
 '<path d="M70 450l160-280 95 165 80-135 125 250" fill="#005a61"/><path d="M190 240l40-70 40 70-40-15" fill="#fff4db"/><circle cx="435" cy="125" r="50" fill="#ff6600"/>',
 '<path d="M370 100a190 190 0 1 0 135 310A185 185 0 0 1 370 100" fill="#005a61"/><path d="M450 130l12 30 32 2-25 20 8 32-27-18-28 18 9-32-25-20 32-2z" fill="#ffaf52"/>',
 Array.from({length:5},(_,i)=>`<path d="M0 ${220+i*55}q150-90 300 0t300 0" fill="none" stroke="${i%2?'#ff9d4d':'#005a61'}" stroke-width="22"/>`).join(''),
 '<path d="M200 420V170q210-70 200 0v170q-90 100-160 0" fill="none" stroke="#005a61" stroke-width="28"/><ellipse cx="160" cy="420" rx="70" ry="50" fill="#ff6600"/><ellipse cx="350" cy="350" rx="70" ry="50" fill="#ffaf52"/>'
 ];
 designs.push('<path d="M300 110l50 115 125 10-95 80 30 125-110-65-110 65 30-125-95-80 125-10z" fill="#ffaf52"/><circle cx="130" cy="130" r="20" fill="#005a61"/><circle cx="480" cy="450" r="20" fill="#ff6600"/>');
 const motif=engraved?'<path d="M180 300h240M230 245l70-85 70 85M230 355l70 85 70-85" stroke="#005a61" stroke-width="18" fill="none"/>':designs[index%designs.length];
 return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">${motif}</svg>`;
};
