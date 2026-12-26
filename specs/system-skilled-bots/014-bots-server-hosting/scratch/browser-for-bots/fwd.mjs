// fwd.mjs out <socket> <port>: socket -> 127.0.0.1:port | in <socket> <port>: 127.0.0.1:port -> socket
import net from 'node:net'; const [,,way,sock,port]=process.argv;
const pipe=(a,b)=>{a.pipe(b);b.pipe(a);a.on('error',()=>b.destroy());b.on('error',()=>a.destroy())};
if(way==='out') net.createServer(c=>pipe(c,net.connect(+port,'127.0.0.1'))).listen(sock);
else net.createServer(c=>pipe(c,net.connect(sock))).listen(+port,'127.0.0.1');
