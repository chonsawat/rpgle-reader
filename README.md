# RPGLE Reader (Tranditional)
This PWA was written in `Reactjs` + `Vite` so build by

1. `npm install` to install node module
2. `npm run build` to build app
3. `npm run preview` to open builded app on web
4. Install the web into app (PWA) - now you can use offline

## Example
Upload file

![alt text](./README/image-1.png)

---
All Subroutine name, Main subroutine flow, and Database Migration List

![w:900](./README/image-2.png)

---
Top left Panel: List of subroutine and callee subroutine

![alt text](README/image-3.png)

---
Top Right Panel: Subroutine called follow main scope call (by selected line)

![alt text](README/image-4.png)

---
Bottom Right Panel: show where `WRITE`, `UPDATE`, and `DELETE` in uploaded file.

![alt text](README/image-5.png)

---
Search Popup (`CTRL + F`)
Find and show the matched line in which subroutine.
- Click to jump to that line

![alt text](README/image-6.png)

---
Scope Popup (`Alt + Click` or Pink dot in front of line)
- Pink dot will appear only the focus scope (`IF` `ELSE` `END`)
- You can jump to selected line by press `S` key.

![alt text](README/image-7.png)

---
Others 
- Color the subroutine scope at the front of line
- Panel can hidden by bottom left
- Press `H` to open hotkeys panel
