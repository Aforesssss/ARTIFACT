// Ridge in dual form. Positive example weights scale the diagonal penalty
// lambda / weight, so PRESS leave-one-out remains exact for fixed weights.
export function fitExamples(rows,labels,lambda=.15,weights=null){
  const n=rows.length,dimension=rows[0].length;
  if(weights&&(weights.length!==n||weights.some(weight=>!Number.isFinite(weight)||weight<=0))){
    throw new RangeError('Example weights must be finite and positive');
  }
  const x=rows.map(row=>[...row,.5]);
  const dot=(a,b)=>a.reduce((sum,value,i)=>sum+value*b[i],0);
  const lower=Array.from({length:n},(_,i)=>new Float64Array(i+1));
  for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
    let value=dot(x[i],x[j]);
    if(i===j)value+=lambda/(weights?.[i]??1);
    for(let k=0;k<j;k++)value-=lower[i][k]*lower[j][k];
    lower[i][j]=i===j?Math.sqrt(Math.max(1e-12,value)):value/lower[j][j];
  }
  const alpha=new Float64Array(n);
  for(let i=0;i<n;i++){
    let value=labels[i];
    for(let j=0;j<i;j++)value-=lower[i][j]*alpha[j];
    alpha[i]=value/lower[i][i];
  }
  for(let i=n-1;i>=0;i--){
    let value=alpha[i];
    for(let j=i+1;j<n;j++)value-=lower[j][i]*alpha[j];
    alpha[i]=value/lower[i][i];
  }
  const w=Array(dimension+1).fill(0);
  for(let i=0;i<n;i++)for(let j=0;j<w.length;j++)w[j]+=alpha[i]*x[i][j];

  // Diagonal of A^-1 = L^-T L^-1 is the squared norm of each column of L^-1.
  const column=new Float64Array(n);
  const loo=labels.map((label,i)=>{
    column[i]=1/lower[i][i];
    let diagonal=column[i]**2;
    for(let j=i+1;j<n;j++){
      let sum=0;
      for(let k=i;k<j;k++)sum+=lower[j][k]*column[k];
      column[j]=-sum/lower[j][j];
      diagonal+=column[j]**2;
    }
    return label-alpha[i]/diagonal;
  });
  return {w:w.slice(0,dimension),bias:w[dimension]*.5,loo,predictions:x.map(row=>dot(row,w))};
}
